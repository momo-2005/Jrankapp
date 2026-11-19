import type { Match, SeasonData } from "./types";

export type NextRound = {
  round: number;
  /** その節の、updatedAt 以降にキックオフする scheduled の試合。キックオフ順（同じなら matchId の昇順） */
  matches: Match[];
};

/** 次節（spec 4 章「画面 1：節ごとの試合」の「次節の決め方」）。次節が無ければ null */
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

/** 最終節：試合の round の最大値（試合が無ければ 0） */
export function finalRound(data: SeasonData): number {
  return data.matches.reduce((max, m) => Math.max(max, m.round), 0);
}

/** 第 round 節の全試合（状態を問わない）をキックオフ順（同じなら matchId の昇順）に（spec 4 章「画面 1：節ごとの試合」） */
export function roundMatches(data: SeasonData, round: number): Match[] {
  return data.matches
    .filter((m) => m.round === round)
    .sort(
      (a, b) =>
        Date.parse(a.kickoff) - Date.parse(b.kickoff) ||
        (a.matchId < b.matchId ? -1 : a.matchId > b.matchId ? 1 : 0),
    );
}

/** 節ごとの試合のスコア欄：`2–1` / 延期 / vs */
export function scoreLabel(match: Match): string {
  if (match.status === "finished") return `${match.homeScore}–${match.awayScore}`;
  return match.status === "postponed" ? "延期" : "vs";
}
