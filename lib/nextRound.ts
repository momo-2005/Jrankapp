import type { Match, SeasonData } from "./types";

export type NextRound = {
  round: number;
  /** その節の、updatedAt 以降にキックオフする scheduled の試合。キックオフ順（同じなら matchId の昇順） */
  matches: Match[];
};

/** 次節の対戦カード（spec 4 章「画面 2 の下：次節の対戦カード」）。次節が無ければ null */
export function nextRound(data: SeasonData): NextRound | null {
  const asOf = Date.parse(data.updatedAt);
  const upcoming = data.matches
    .filter((m) => m.status === "scheduled" && Date.parse(m.kickoff) >= asOf)
    .sort(
      (a, b) =>
        Date.parse(a.kickoff) - Date.parse(b.kickoff) ||
        (a.matchId < b.matchId ? -1 : a.matchId > b.matchId ? 1 : 0),
    );
  if (upcoming.length === 0) return null;
  const round = upcoming[0].round;
  return { round, matches: upcoming.filter((m) => m.round === round) };
}

/** 第 round 節の全試合（状態を問わない）をキックオフ順（同じなら matchId の昇順）に（spec 4 章「画面 2 の下：節の試合結果」） */
export function roundMatches(data: SeasonData, round: number): Match[] {
  return data.matches
    .filter((m) => m.round === round)
    .sort(
      (a, b) =>
        Date.parse(a.kickoff) - Date.parse(b.kickoff) ||
        (a.matchId < b.matchId ? -1 : a.matchId > b.matchId ? 1 : 0),
    );
}

/** 節の試合結果のスコア欄：`2–1` / 延期 / 未実施 */
export function scoreLabel(match: Match): string {
  if (match.status === "finished") return `${match.homeScore}–${match.awayScore}`;
  return match.status === "postponed" ? "延期" : "未実施";
}
