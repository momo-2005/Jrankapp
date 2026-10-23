import type { Category, Club, Match, MatchStatus, SeasonData } from "@/lib/types";

export function club(clubId: string, category: Category = "j1"): Club {
  return {
    clubId,
    sourceTeamId: `src-${clubId}`,
    category,
    name: `${clubId} FC`,
    shortName: clubId,
    color: "#336699",
  };
}

let matchSeq = 0;

/** 終了試合。score を省くと未実施（scheduled） */
export function match(
  round: number,
  homeClubId: string,
  awayClubId: string,
  score?: [number, number],
  status: MatchStatus = score ? "finished" : "scheduled",
): Match {
  matchSeq += 1;
  return {
    matchId: `m${matchSeq}`,
    round,
    kickoff: `2026-08-${String(round).padStart(2, "0")}T10:00:00Z`,
    homeClubId,
    awayClubId,
    status,
    homeScore: status === "finished" && score ? score[0] : null,
    awayScore: status === "finished" && score ? score[1] : null,
  };
}

export function season(clubIds: string[], matches: Match[], category: Category = "j1"): SeasonData {
  return {
    season: "2026-2027",
    category,
    totalRounds: 38,
    updatedAt: "2026-10-22T06:00:00+09:00",
    clubs: clubIds.map((id) => club(id, category)),
    matches,
  };
}
