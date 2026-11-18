// 上位・下位との相性（spec 4 章 画面 3「上位・下位との相性」）
import { computeStandings, lastPlayedRound } from "./standings";
import type { SeasonData } from "./types";

export type SplitRecord = {
  /** 相手の順位の範囲（例：1〜10 位） */
  fromRank: number;
  toRank: number;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  points: number;
};

export type OpponentSplit = { upper: SplitRecord; lower: SplitRecord };

/** 消化済みの試合が無いシーズンは null（欄ごと出さない） */
export function opponentSplit(data: SeasonData, clubId: string): OpponentSplit | null {
  const last = lastPlayedRound(data);
  if (last === 0) return null;
  const standings = computeStandings(data, last);
  const n = standings.length;
  const half = Math.ceil(n / 2);
  const rankOf = new Map(standings.map((r) => [r.clubId, r.rank]));
  const empty = (fromRank: number, toRank: number): SplitRecord => ({
    fromRank,
    toRank,
    played: 0,
    won: 0,
    drawn: 0,
    lost: 0,
    points: 0,
  });
  const upper = empty(1, half);
  const lower = empty(half + 1, n);

  for (const m of data.matches) {
    if (m.status !== "finished" || m.homeScore === null || m.awayScore === null) continue;
    const isHome = m.homeClubId === clubId;
    if (!isHome && m.awayClubId !== clubId) continue;
    const rank = rankOf.get(isHome ? m.awayClubId : m.homeClubId);
    if (rank === undefined) continue;
    const side = rank <= half ? upper : lower;
    const [scored, conceded] = isHome ? [m.homeScore, m.awayScore] : [m.awayScore, m.homeScore];
    side.played += 1;
    if (scored > conceded) {
      side.won += 1;
      side.points += 3;
    } else if (scored === conceded) {
      side.drawn += 1;
      side.points += 1;
    } else {
      side.lost += 1;
    }
  }
  return { upper, lower };
}

/** 「4試合 2勝1分1敗 1試合平均 1.75点」。試合が無ければ「試合なし」 */
export function splitLabel(record: Pick<SplitRecord, "played" | "won" | "drawn" | "lost" | "points">): string {
  if (record.played === 0) return "試合なし";
  const average = (Math.round((record.points / record.played) * 100) / 100).toFixed(2);
  return `${record.played}試合 ${record.won}勝${record.drawn}分${record.lost}敗 1試合平均 ${average}点`;
}
