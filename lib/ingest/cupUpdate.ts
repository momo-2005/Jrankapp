// カップ戦の現行シーズンの取り込み（spec 5.11）
import { promises as fs } from "node:fs";
import path from "node:path";
import { CUP_ROUND_CANDIDATES, CUPS } from "../cups";
import type { ClubEntry, CupData, CupId, CupMatch } from "../types";
import { buildCupTeams, normalizeCupEvent, validateCup } from "./cup";
import { fetchRound, IngestError, type FetchLike, type TsdbEvent } from "./thesportsdb";
import { withRateLimitRetry, writeAtomic } from "./common";

export type CupUpdateDeps = {
  dataDir: string;
  clubs: readonly ClubEntry[];
  fetchImpl: FetchLike;
  key: string;
  now: () => Date;
  sleep: (ms: number) => Promise<void>;
  full?: boolean;
  /** 朝の起動だけに付ける。C のすべてを取って新しいラウンドの日程を拾う（spec 5.11-2） */
  discover?: boolean;
  log?: (message: string) => void;
};

export type CupResult =
  | { cup: CupId; status: "updated" | "unchanged"; rounds: number[] }
  | { cup: CupId; status: "failed"; error: string };

export function cupFilePath(dataDir: string, cup: CupId): string {
  return path.join(dataDir, "cups", `${cup}.json`);
}

/** 取得するラウンドを決める（spec 5.11-2） */
export function selectCupRounds(
  existing: CupData | null,
  now: Date,
  options: { full?: boolean; discover?: boolean } = {},
): number[] {
  if (!existing || options.full || options.discover) return [...CUP_ROUND_CANDIDATES];

  // 5.1-2-1 の前の 2 つ：過去のキックオフで finished 以外の試合があるラウンド／直近の未来の試合のラウンド
  const rounds = new Set<number>();
  const nowMs = now.getTime();
  let next: CupMatch | null = null;
  for (const match of existing.matches) {
    if (match.status === "finished") continue;
    const kickoffMs = Date.parse(match.kickoff);
    if (kickoffMs < nowMs) rounds.add(match.round);
    else if (!next || kickoffMs < Date.parse(next.kickoff)) next = match;
  }
  if (next) rounds.add(next.round);

  // C の並び順で返す（ログを読みやすくするため）
  return CUP_ROUND_CANDIDATES.filter((r) => rounds.has(r)).concat(
    [...rounds].filter((r) => !CUP_ROUND_CANDIDATES.includes(r)).sort((a, b) => a - b),
  );
}

/** 同じ matchId の保存済み試合を置き換える。取得結果に無かった試合も消さない（spec 5.11-4） */
export function mergeCupMatches(existing: readonly CupMatch[], fetched: readonly CupMatch[]): CupMatch[] {
  const fetchedIds = new Set(fetched.map((m) => m.matchId));
  return [...existing.filter((m) => !fetchedIds.has(m.matchId)), ...fetched].sort(
    (a, b) => Date.parse(a.kickoff) - Date.parse(b.kickoff) || a.matchId.localeCompare(b.matchId),
  );
}

export async function readCupData(file: string): Promise<CupData | null> {
  let text: string;
  try {
    text = await fs.readFile(file, "utf8");
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw err;
  }
  try {
    return JSON.parse(text) as CupData;
  } catch {
    throw new IngestError(`${file} が JSON として読めません（--full で作り直せます）`);
  }
}

/**
 * 1 大会の 1 シーズン分のラウンドを取得して正規化する（5.11・5.12 で共通）。
 * 要求したラウンドと違うラウンドの試合が返ったら失敗にする（取得していないラウンドを黙って置き換えないため）
 */
export async function fetchCupRounds(
  cup: CupId,
  season: string,
  rounds: readonly number[],
  deps: Pick<CupUpdateDeps, "fetchImpl" | "key" | "sleep" | "log">,
  throttle: () => Promise<void>,
): Promise<{ events: TsdbEvent[]; matches: CupMatch[] }> {
  const log = deps.log ?? (() => {});
  const warn = (message: string) => log(`[${cup}] 警告: ${message}`);
  const events: TsdbEvent[] = [];
  const matches: CupMatch[] = [];
  for (const round of rounds) {
    const fetched = await withRateLimitRetry(
      `[${cup}] ラウンド ${round}`,
      () => fetchRound(deps.fetchImpl, deps.key, CUPS[cup].leagueId, round, season),
      deps,
      throttle,
    );
    for (const e of fetched) {
      const match = normalizeCupEvent(e, warn);
      if (match.round !== round) {
        throw new IngestError(`ラウンド ${round} の応答にラウンド ${match.round} の試合が含まれています (${match.matchId})`);
      }
      events.push(e);
      matches.push(match);
    }
  }
  return { events, matches };
}

const withoutUpdatedAt = (data: CupData) => JSON.stringify({ ...data, updatedAt: "" });

/** 1 大会の現行シーズンを更新する（spec 5.11-2〜6）。失敗したら例外（ファイルは書き換えない） */
export async function updateCup(
  cup: CupId,
  deps: CupUpdateDeps,
  throttle: () => Promise<void>,
): Promise<Exclude<CupResult, { status: "failed" }>> {
  const file = cupFilePath(deps.dataDir, cup);
  const season = CUPS[cup].currentSeason;
  const existing = await readCupData(file).catch((err) => {
    if (deps.full && err instanceof IngestError) return null;
    throw err;
  });
  // シーズンが切り替わったら、前のシーズンの試合と混ぜない
  const base = existing && existing.season === season ? existing : null;
  const rounds = selectCupRounds(base, deps.now(), { full: deps.full, discover: deps.discover });

  const { events, matches: fetched } = await fetchCupRounds(cup, season, rounds, deps, throttle);
  const matches = mergeCupMatches(base?.matches ?? [], fetched);

  const next: CupData = {
    cup,
    season,
    updatedAt: existing?.updatedAt ?? "",
    teams: buildCupTeams(matches, events, deps.clubs, base?.teams ?? []),
    matches,
  };
  const errors = validateCup(next);
  if (errors.length > 0) {
    throw new IngestError(`バリデーションに失敗しました:\n  ${errors.join("\n  ")}`);
  }

  if (existing && withoutUpdatedAt(existing) === withoutUpdatedAt(next)) {
    return { cup, status: "unchanged", rounds };
  }
  next.updatedAt = deps.now().toISOString();
  await fs.mkdir(path.dirname(file), { recursive: true });
  await writeAtomic(file, `${JSON.stringify(next, null, 2)}\n`);
  return { cup, status: "updated", rounds };
}

/** 大会を順に更新する。1 大会が失敗してもほかは続ける（spec 5.1-5） */
export async function runCupUpdates(
  cups: readonly CupId[],
  deps: CupUpdateDeps,
  throttle: () => Promise<void>,
): Promise<CupResult[]> {
  const log = deps.log ?? (() => {});
  const results: CupResult[] = [];
  for (const cup of cups) {
    try {
      const result = await updateCup(cup, deps, throttle);
      log(`[${cup}] ${result.status}（取得したラウンド: ${result.rounds.join(", ") || "なし"}）`);
      results.push(result);
    } catch (err) {
      const error = err instanceof Error ? err.message : String(err);
      log(`[${cup}] 失敗: ${error}`);
      results.push({ cup, status: "failed", error });
    }
  }
  return results;
}
