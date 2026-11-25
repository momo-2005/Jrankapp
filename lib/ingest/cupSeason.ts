// 過去のカップ戦の取り込み（spec 5.12）
import { promises as fs } from "node:fs";
import path from "node:path";
import { CUP_ROUND_CANDIDATES, CUPS } from "../cups";
import { CUP_IDS, type ClubEntry, type CupData, type CupId } from "../types";
import { buildCupTeams, validateCup } from "./cup";
import { createThrottle, writeAtomic } from "./common";
import { fetchCupRounds, mergeCupMatches } from "./cupUpdate";
import { IngestError, type FetchLike } from "./thesportsdb";

export type FetchCupDeps = {
  dataDir: string;
  clubs: readonly ClubEntry[];
  fetchImpl: FetchLike;
  key: string;
  now: () => Date;
  sleep: (ms: number) => Promise<void>;
  log?: (message: string) => void;
};

export function cupSeasonFilePath(dataDir: string, season: string, cup: CupId): string {
  return path.join(dataDir, "cups", "seasons", season, `${cup}.json`);
}

const isCupId = (value: string): value is CupId => (CUP_IDS as readonly string[]).includes(value);

/** 過去のカップ戦を 1 大会・1 シーズン取り込む（spec 5.12）。表に無い組み合わせは何も取得せず exitCode 1 */
export async function runFetchCup(
  cupArg: string,
  season: string,
  deps: FetchCupDeps,
): Promise<{ exitCode: 0 | 1 }> {
  const log = deps.log ?? (() => {});
  if (!isCupId(cupArg)) {
    log(`対象外の大会です: ${cupArg}（${CUP_IDS.join(", ")} から選んでください）`);
    return { exitCode: 1 };
  }
  const cup = cupArg;
  const past = CUPS[cup].pastSeasons;
  if (!past.includes(season)) {
    log(`${CUPS[cup].label} の過去シーズンではありません: ${season}（${past.join(", ")} から選んでください）`);
    return { exitCode: 1 };
  }

  try {
    const throttle = createThrottle(deps.sleep);
    const { events, matches: fetched } = await fetchCupRounds(cup, season, CUP_ROUND_CANDIDATES, deps, throttle);
    if (fetched.length === 0) throw new IngestError("全ラウンドを合わせて試合がありません");

    // 同じ試合が 2 つのラウンドで返っても 1 つにまとめる（matchId の重複でバリデーションに落ちないように）
    const matches = mergeCupMatches([], fetched);
    const data: CupData = {
      cup,
      season,
      updatedAt: deps.now().toISOString(),
      teams: buildCupTeams(matches, events, deps.clubs),
      matches,
    };
    const errors = validateCup(data);
    if (errors.length > 0) throw new IngestError(`バリデーションに失敗しました:\n  ${errors.join("\n  ")}`);

    for (const m of matches) {
      if (m.status !== "finished") log(`[${cup} ${season}] 警告: 終わっていない試合があります (${m.matchId}: ${m.status})`);
    }

    const file = cupSeasonFilePath(deps.dataDir, season, cup);
    await fs.mkdir(path.dirname(file), { recursive: true });
    await writeAtomic(file, `${JSON.stringify(data, null, 2)}\n`);
    log(`[${cup} ${season}] 書き出しました（${data.teams.length} チーム・${data.matches.length} 試合）`);
    return { exitCode: 0 };
  } catch (err) {
    log(`[${cup} ${season}] 失敗: ${err instanceof Error ? err.message : String(err)}`);
    return { exitCode: 1 };
  }
}
