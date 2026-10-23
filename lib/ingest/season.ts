// 過去シーズンの取り込み（spec 5.4）
import { promises as fs } from "node:fs";
import path from "node:path";
import { PAST_SEASONS } from "../config";
import type { Category, Club, ClubEntry, Match, SeasonData } from "../types";
import { IngestError, normalizeEvent, type FetchLike } from "./thesportsdb";
import { createThrottle, fetchRoundWithRetry, validateSeason, writeAtomic } from "./update";

/** これより先まで試合が続いたら取得の失敗にする（spec 5.4-2-2） */
export const MAX_ROUNDS = 60;

export type FetchSeasonDeps = {
  dataDir: string;
  clubs: ClubEntry[];
  fetchImpl: FetchLike;
  key: string;
  now: () => Date;
  sleep: (ms: number) => Promise<void>;
  log?: (message: string) => void;
};

export function seasonFilePath(dataDir: string, season: string, category: Category): string {
  return path.join(dataDir, "seasons", season, `${category}.json`);
}

async function fetchCategory(
  season: string,
  category: Category,
  deps: FetchSeasonDeps,
  throttle: () => Promise<void>,
): Promise<SeasonData> {
  const log = deps.log ?? (() => {});
  const warn = (message: string) => log(`[${season} ${category}] 警告: ${message}`);
  // 突き合わせの時点で、そのシーズンのカテゴリを入れた Club にしておく
  const bySourceId = new Map<string, Club>(deps.clubs.map((c) => [c.sourceTeamId, { ...c, category }]));
  const unknown = new Map<string, string>();

  const matches: Match[] = [];
  let totalRounds = 0;
  for (let round = 1; round <= MAX_ROUNDS; round++) {
    const events = await fetchRoundWithRetry(category, round, season, deps, throttle);
    if (events.length === 0) {
      if (round === 1) throw new IngestError("第1節に試合がありません");
      totalRounds = round - 1;
      break;
    }
    for (const e of events) {
      for (const [id, name] of [
        [e.idHomeTeam, e.strHomeTeam],
        [e.idAwayTeam, e.strAwayTeam],
      ]) {
        if (!bySourceId.has(id ?? "")) unknown.set(id ?? "", name ?? "");
      }
      const match = normalizeEvent(e, bySourceId, warn);
      if (match.round !== round) {
        throw new IngestError(`第${round}節の応答に第${match.round}節の試合が含まれています (${match.matchId})`);
      }
      matches.push(match);
    }
  }
  if (totalRounds === 0) throw new IngestError(`第${MAX_ROUNDS}節まで取っても試合が続いています`);

  // 知らないクラブは全部まとめて出し、人が clubs.json に一度で足せるようにする
  if (unknown.size > 0) {
    const list = [...unknown].map(([id, name]) => `idTeam=${id} strTeam=${name}`).join("\n  ");
    throw new IngestError(`data/clubs.json に無いチームがあります:\n  ${list}`);
  }
  for (const m of matches) {
    if (m.status !== "finished") warn(`終わっていない試合があります (${m.matchId}: ${m.status})`);
  }

  const appearing = new Set(matches.flatMap((m) => [m.homeClubId, m.awayClubId]));
  const data: SeasonData = {
    season,
    category,
    totalRounds,
    updatedAt: deps.now().toISOString(),
    clubs: deps.clubs.filter((c) => appearing.has(c.clubId)).map((c) => ({ ...c, category })),
    matches: matches.sort(
      (a, b) => a.round - b.round || a.kickoff.localeCompare(b.kickoff) || a.matchId.localeCompare(b.matchId),
    ),
  };
  const errors = validateSeason(data);
  if (errors.length > 0) {
    throw new IngestError(`バリデーションに失敗しました:\n  ${errors.join("\n  ")}`);
  }
  return data;
}

/** 過去シーズンを取り込む。categories を省略したらそのシーズンの全カテゴリ（spec 5.4） */
export async function runFetchSeason(
  season: string,
  categories: readonly string[],
  deps: FetchSeasonDeps,
): Promise<{ exitCode: 0 | 1 }> {
  const log = deps.log ?? (() => {});
  const available = Object.hasOwn(PAST_SEASONS, season) ? PAST_SEASONS[season] : undefined;
  if (!available) {
    log(`対象外のシーズンです: ${season}（${Object.keys(PAST_SEASONS).join(", ")} から選んでください）`);
    return { exitCode: 1 };
  }
  const invalid = categories.filter((c) => !(available as readonly string[]).includes(c));
  if (invalid.length > 0) {
    log(`${season} に無いカテゴリです: ${invalid.join(", ")}（${available.join(", ")} から選んでください）`);
    return { exitCode: 1 };
  }

  const throttle = createThrottle(deps.sleep);
  let failed = false;
  for (const category of categories.length > 0 ? (categories as Category[]) : available) {
    try {
      const data = await fetchCategory(season, category, deps, throttle);
      const file = seasonFilePath(deps.dataDir, season, category);
      await fs.mkdir(path.dirname(file), { recursive: true });
      await writeAtomic(file, data);
      log(`[${season} ${category}] 書き出しました（${data.totalRounds} 節・${data.clubs.length} クラブ・${data.matches.length} 試合）`);
    } catch (err) {
      failed = true;
      log(`[${season} ${category}] 失敗: ${err instanceof Error ? err.message : String(err)}`);
    }
  }
  return { exitCode: failed ? 1 : 0 };
}
