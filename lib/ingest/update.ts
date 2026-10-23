// 試合結果の取り込み（spec 5.1）
import { promises as fs } from "node:fs";
import path from "node:path";
import { LEAGUE_IDS, SEASON, TOTAL_ROUNDS } from "../config";
import { CATEGORIES, type Category, type Club, type ClubEntry, type Match, type SeasonData } from "../types";
import {
  fetchRound,
  IngestError,
  normalizeEvent,
  RateLimitError,
  type FetchLike,
  type TsdbEvent,
} from "./thesportsdb";

/** リクエストの間隔（spec 3 章：5 秒以上） */
export const REQUEST_INTERVAL_MS = 5000;

/** HTTP 429 の再試行（spec 5.1-2-2） */
export const RATE_LIMIT_MAX_RETRIES = 5;
export const RATE_LIMIT_DEFAULT_WAIT_SEC = 60;
export const RATE_LIMIT_MAX_WAIT_SEC = 300;

export type UpdateDeps = {
  dataDir: string;
  clubs: ClubEntry[];
  fetchImpl: FetchLike;
  key: string;
  now: () => Date;
  sleep: (ms: number) => Promise<void>;
  full?: boolean;
  categories?: readonly Category[];
  log?: (message: string) => void;
};

export type CategoryResult =
  | { category: Category; status: "updated" | "unchanged"; rounds: number[] }
  | { category: Category; status: "failed"; error: string };

/** 取得する節を決める（spec 5.1-2-1） */
export function selectRounds(
  existing: SeasonData | null,
  totalRounds: number,
  now: Date,
  full = false,
): number[] {
  const all = Array.from({ length: totalRounds }, (_, i) => i + 1);
  if (!existing || full) return all;

  const rounds = new Set<number>();
  const nowMs = now.getTime();
  let next: Match | null = null;

  for (const match of existing.matches) {
    if (match.status === "finished") continue;
    const kickoffMs = Date.parse(match.kickoff);
    if (kickoffMs < nowMs) {
      rounds.add(match.round);
    } else if (!next || kickoffMs < Date.parse(next.kickoff)) {
      next = match;
    }
  }
  if (next) rounds.add(next.round);

  const roundsWithMatches = new Set(existing.matches.map((m) => m.round));
  for (const round of all) {
    if (!roundsWithMatches.has(round)) rounds.add(round);
  }

  return [...rounds].sort((a, b) => a - b);
}

/** 取得した試合で、同じ matchId の保存済み試合を置き換える（spec 5.1-2-4） */
export function mergeMatches(existing: Match[], fetched: Match[]): Match[] {
  const fetchedIds = new Set(fetched.map((m) => m.matchId));
  return [...existing.filter((m) => !fetchedIds.has(m.matchId)), ...fetched].sort(
    (a, b) =>
      a.round - b.round ||
      a.kickoff.localeCompare(b.kickoff) ||
      a.matchId.localeCompare(b.matchId),
  );
}

const isScore = (v: number | null) => v !== null && Number.isInteger(v) && v >= 0;

/** spec 6 章の制約を満たしているか。違反のメッセージを返す（空なら妥当） */
export function validateSeason(data: SeasonData): string[] {
  const errors: string[] = [];
  const clubIds = new Set<string>();

  if (data.clubs.length === 0) errors.push("clubs が空です");
  for (const club of data.clubs) {
    if (clubIds.has(club.clubId)) errors.push(`clubId が重複しています: ${club.clubId}`);
    clubIds.add(club.clubId);
  }

  const matchIds = new Set<string>();
  for (const m of data.matches) {
    const where = `試合 ${m.matchId || "(matchId なし)"}`;
    if (!m.matchId) errors.push(`${where}: matchId がありません`);
    else if (matchIds.has(m.matchId)) errors.push(`${where}: matchId が重複しています`);
    matchIds.add(m.matchId);

    if (!Number.isInteger(m.round) || m.round < 1 || m.round > data.totalRounds) {
      errors.push(`${where}: round が範囲外です (${m.round})`);
    }
    if (Number.isNaN(Date.parse(m.kickoff))) errors.push(`${where}: kickoff が不正です`);
    for (const id of [m.homeClubId, m.awayClubId]) {
      if (!clubIds.has(id)) errors.push(`${where}: clubs.json に無いクラブです (${id})`);
    }
    if (m.homeClubId === m.awayClubId) errors.push(`${where}: ホームとアウェイが同じクラブです`);
    if (m.status === "finished") {
      if (!isScore(m.homeScore) || !isScore(m.awayScore)) {
        errors.push(`${where}: finished なのにスコアがありません`);
      }
    } else if (m.homeScore !== null || m.awayScore !== null) {
      errors.push(`${where}: ${m.status} なのにスコアがあります`);
    }
  }
  return errors;
}

export function dataFilePath(dataDir: string, category: Category): string {
  return path.join(dataDir, `${category}.json`);
}

export async function readExisting(file: string): Promise<SeasonData | null> {
  let text: string;
  try {
    text = await fs.readFile(file, "utf8");
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw err;
  }
  try {
    return JSON.parse(text) as SeasonData;
  } catch {
    throw new IngestError(`${file} が JSON として読めません（--full で作り直せます）`);
  }
}

/** 途中で落ちても既存ファイルを壊さないよう、一時ファイルに書いてから置き換える */
export async function writeAtomic(file: string, data: SeasonData | string): Promise<void> {
  const tmp = `${file}.${process.pid}.tmp`;
  try {
    await fs.writeFile(tmp, typeof data === "string" ? data : `${JSON.stringify(data, null, 2)}\n`, "utf8");
    await fs.rename(tmp, file);
  } catch (err) {
    await fs.rm(tmp, { force: true });
    throw err;
  }
}

const withoutUpdatedAt = (data: SeasonData) => JSON.stringify({ ...data, updatedAt: "" });

/** リクエストの間を REQUEST_INTERVAL_MS あける関数を作る（最初の 1 回は待たない） */
export function createThrottle(sleep: (ms: number) => Promise<void>): () => Promise<void> {
  let first = true;
  return async () => {
    if (!first) await sleep(REQUEST_INTERVAL_MS);
    first = false;
  };
}

/** 429 なら Retry-After 秒待って同じリクエストを再試行する（spec 5.1-2-2）。what はログ用（例「[j1] 第3節」） */
export async function withRateLimitRetry<T>(
  what: string,
  request: () => Promise<T>,
  deps: Pick<UpdateDeps, "sleep" | "log">,
  throttle: () => Promise<void>,
): Promise<T> {
  const log = deps.log ?? (() => {});
  for (let attempt = 0; ; attempt++) {
    // 再試行でも 5 秒間隔を守るため、429 の待ちの後にも throttle が入る（待ちは Retry-After + 5 秒）
    await throttle();
    try {
      return await request();
    } catch (err) {
      if (!(err instanceof RateLimitError) || attempt >= RATE_LIMIT_MAX_RETRIES) throw err;
      const waitSec = Math.min(err.retryAfterSec ?? RATE_LIMIT_DEFAULT_WAIT_SEC, RATE_LIMIT_MAX_WAIT_SEC);
      log(`${what}が 429。${waitSec} 秒待って再試行します（${attempt + 1}/${RATE_LIMIT_MAX_RETRIES}）`);
      await deps.sleep(waitSec * 1000);
    }
  }
}

export function fetchRoundWithRetry(
  category: Category,
  round: number,
  season: string,
  deps: Pick<UpdateDeps, "fetchImpl" | "key" | "sleep" | "log">,
  throttle: () => Promise<void>,
): Promise<TsdbEvent[]> {
  return withRateLimitRetry(
    `[${category}] 第${round}節`,
    () => fetchRound(deps.fetchImpl, deps.key, LEAGUE_IDS[category], round, season),
    deps,
    throttle,
  );
}

async function updateCategory(
  category: Category,
  deps: UpdateDeps,
  throttle: () => Promise<void>,
): Promise<Exclude<CategoryResult, { status: "failed" }>> {
  const log = deps.log ?? (() => {});
  const file = dataFilePath(deps.dataDir, category);
  // --full でも「変化があるときだけ上書き」（spec 5.1-2-6）の比較には既存データを使う。
  // 既存ファイルが壊れていても、--full なら作り直せるようにする
  const existing = await readExisting(file).catch((err) => {
    if (deps.full && err instanceof IngestError) return null;
    throw err;
  });
  const rounds = selectRounds(existing, TOTAL_ROUNDS, deps.now(), deps.full);

  const clubs = deps.clubs.filter((c): c is Club => c.category === category);
  const bySourceId = new Map(clubs.map((c) => [c.sourceTeamId, c]));
  const warn = (message: string) => log(`[${category}] 警告: ${message}`);

  const fetched: Match[] = [];
  for (const round of rounds) {
    const events = await fetchRoundWithRetry(category, round, SEASON, deps, throttle);
    const matches = events.map((e) => normalizeEvent(e, bySourceId, warn));
    // 取得していない節の試合を黙って置き換えないよう、要求した節と一致するかを確かめる
    const stray = matches.find((m) => m.round !== round);
    if (stray) {
      throw new IngestError(`第${round}節の応答に第${stray.round}節の試合が含まれています (${stray.matchId})`);
    }
    fetched.push(...matches);
  }

  const next: SeasonData = {
    season: SEASON,
    category,
    totalRounds: TOTAL_ROUNDS,
    updatedAt: existing?.updatedAt ?? "",
    clubs,
    matches: mergeMatches(existing?.matches ?? [], fetched),
  };

  const errors = validateSeason(next);
  if (errors.length > 0) {
    throw new IngestError(`バリデーションに失敗しました:\n  ${errors.join("\n  ")}`);
  }

  if (existing && withoutUpdatedAt(existing) === withoutUpdatedAt(next)) {
    return { category, status: "unchanged", rounds };
  }
  next.updatedAt = deps.now().toISOString();
  await writeAtomic(file, next);
  return { category, status: "updated", rounds };
}

/** 全カテゴリを更新する。1 つでも失敗したら exitCode 1（spec 5.1-4） */
export async function runUpdate(
  deps: UpdateDeps,
): Promise<{ exitCode: 0 | 1; results: CategoryResult[] }> {
  const log = deps.log ?? (() => {});
  const throttle = createThrottle(deps.sleep);

  const results: CategoryResult[] = [];
  for (const category of deps.categories ?? CATEGORIES) {
    try {
      const result = await updateCategory(category, deps, throttle);
      log(`[${category}] ${result.status}（取得した節: ${result.rounds.join(", ") || "なし"}）`);
      results.push(result);
    } catch (err) {
      const error = err instanceof Error ? err.message : String(err);
      log(`[${category}] 失敗: ${error}`);
      results.push({ category, status: "failed", error });
    }
  }
  return { exitCode: results.some((r) => r.status === "failed") ? 1 : 0, results };
}
