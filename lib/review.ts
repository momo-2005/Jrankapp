// シーズンの振り返り（spec 4 章 画面 1「シーズンの振り返り」）。過去シーズンの画面 1 に出す
import { clubMatchRows, clubRecords, type Streak } from "./clubDetail";
import { computeProgress } from "./standings";
import type { Match, SeasonData, StandingRow } from "./types";

export type RankMove = { clubId: string; from: number; fromRound: number; final: number };
export type ClubStreak = { clubId: string; streak: Streak };

export type SeasonReview = {
  leaderChanges: number;
  longestLeader: { clubId: string; rounds: number };
  /** 最大が 0 なら null（「—」） */
  biggestRise: RankMove | null;
  biggestFall: RankMove | null;
  longestWinStreak: ClubStreak;
  longestUnbeaten: ClubStreak;
  mostGoals: { clubId: string; goals: number };
  fewestConceded: { clubId: string; goals: number };
  /** スコアのある finished の試合が無ければ null（行を出さない） */
  biggestMargin: Match | null;
};

/**
 * 最終順位の順に並んだ候補から、score が最大のものを選ぶ。
 * 厳密に上回ったときだけ入れ替えるので、同点なら最終順位の上の方が残る
 */
function pickMax<T>(candidates: T[], score: (c: T) => number): T {
  let best = candidates[0];
  for (const c of candidates.slice(1)) if (score(c) > score(best)) best = c;
  return best;
}

/** 消化済みの試合が無いシーズンは null（欄ごと出さない） */
export function seasonReview(data: SeasonData): SeasonReview | null {
  const progress = computeProgress(data);
  const final = progress.at(-1);
  if (!final) return null;

  const leaders = progress.map((rows) => rows[0].clubId);
  const leaderChanges = leaders.filter((id, i) => i > 0 && id !== leaders[i - 1]).length;
  const leaderRounds = (clubId: string) => leaders.filter((id) => id === clubId).length;

  // 各クラブの節ごとの順位（index 0 が第 1 節）
  const ranksOf = (clubId: string) => progress.map((rows) => rows.find((r) => r.clubId === clubId)!.rank);
  const moves = final.map((row: StandingRow) => {
    const ranks = ranksOf(row.clubId);
    const lowest = Math.max(...ranks);
    const highest = Math.min(...ranks);
    return {
      row,
      rise: { clubId: row.clubId, from: lowest, fromRound: ranks.indexOf(lowest) + 1, final: row.rank },
      fall: { clubId: row.clubId, from: highest, fromRound: ranks.indexOf(highest) + 1, final: row.rank },
    };
  });
  const rise = pickMax(moves, (m) => m.rise.from - m.rise.final);
  const fall = pickMax(moves, (m) => m.fall.final - m.fall.from);

  const records = final.map((row) => ({ clubId: row.clubId, ...clubRecords(clubMatchRows(data, row.clubId)) }));
  const win = pickMax(records, (r) => r.winStreak.length);
  const unbeaten = pickMax(records, (r) => r.unbeatenStreak.length);

  const mostGoals = pickMax(final, (r) => r.goalsFor);
  const fewestConceded = pickMax(final, (r) => -r.goalsAgainst);

  const finished = data.matches
    .filter((m) => m.status === "finished" && m.homeScore !== null && m.awayScore !== null)
    .sort(
      (a, b) =>
        Date.parse(a.kickoff) - Date.parse(b.kickoff) ||
        (a.matchId < b.matchId ? -1 : a.matchId > b.matchId ? 1 : 0),
    );
  // 得点差 → 総得点。同じならキックオフの早い方（並べ済みなので先に来た方が残る）
  const margin = (m: Match) => Math.abs(m.homeScore! - m.awayScore!) * 1000 + (m.homeScore! + m.awayScore!);
  const biggestMargin = finished.length > 0 ? pickMax(finished, margin) : null;

  return {
    leaderChanges,
    longestLeader: (() => {
      const club = pickMax(final, (r) => leaderRounds(r.clubId));
      return { clubId: club.clubId, rounds: leaderRounds(club.clubId) };
    })(),
    biggestRise: rise.rise.from - rise.rise.final > 0 ? rise.rise : null,
    biggestFall: fall.fall.final - fall.fall.from > 0 ? fall.fall : null,
    longestWinStreak: { clubId: win.clubId, streak: win.winStreak },
    longestUnbeaten: { clubId: unbeaten.clubId, streak: unbeaten.unbeatenStreak },
    mostGoals: { clubId: mostGoals.clubId, goals: mostGoals.goalsFor },
    fewestConceded: { clubId: fewestConceded.clubId, goals: fewestConceded.goalsAgainst },
    biggestMargin,
  };
}
