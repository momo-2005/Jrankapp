// 対戦表（spec 4 章 画面 5）
import { computeStandings, lastPlayedRound } from "./standings";
import type { Club, Match, SeasonData } from "./types";

export type ResultsGrid = {
  /** 行・列の並び：消化済みの最大節の終了時点の全体の順位順 */
  clubs: { club: Club; rank: number }[];
  /** `${home}:${away}` → その組み合わせの試合（キックオフの早い順） */
  cells: Map<string, Match[]>;
};

export const cellKey = (homeClubId: string, awayClubId: string) => `${homeClubId}:${awayClubId}`;

export function resultsGrid(data: SeasonData): ResultsGrid {
  const clubsById = new Map(data.clubs.map((c) => [c.clubId, c]));
  const clubs = computeStandings(data, lastPlayedRound(data)).flatMap((row) => {
    const club = clubsById.get(row.clubId);
    return club ? [{ club, rank: row.rank }] : [];
  });
  const cells = new Map<string, Match[]>();
  const ordered = [...data.matches].sort(
    (a, b) =>
      Date.parse(a.kickoff) - Date.parse(b.kickoff) ||
      (a.matchId < b.matchId ? -1 : a.matchId > b.matchId ? 1 : 0),
  );
  for (const match of ordered) {
    const key = cellKey(match.homeClubId, match.awayClubId);
    cells.set(key, [...(cells.get(key) ?? []), match]);
  }
  return { clubs, cells };
}

export type HomeResult = "win" | "draw" | "loss";

/** ホームから見た結果。finished 以外は null */
export function homeResult(match: Match): HomeResult | null {
  if (match.status !== "finished" || match.homeScore === null || match.awayScore === null) return null;
  if (match.homeScore > match.awayScore) return "win";
  return match.homeScore === match.awayScore ? "draw" : "loss";
}

const RESULT_TEXT: Record<HomeResult, string> = { win: "勝", draw: "分", loss: "負" };

/** マスの読み上げ名（spec 4 章 画面 5） */
export function cellLabel(match: Match, homeName: string, awayName: string): string {
  const result = homeResult(match);
  if (result !== null) {
    return `第${match.round}節 ${homeName} ${match.homeScore}–${match.awayScore} ${awayName} ${RESULT_TEXT[result]}`;
  }
  return `第${match.round}節 ${homeName} 対 ${awayName} ${match.status === "postponed" ? "延期" : "未実施"}`;
}
