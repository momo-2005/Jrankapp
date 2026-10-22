import { computeProgress } from "./standings";
import type { Club, Match, SeasonData } from "./types";

export type MatchResult = "win" | "draw" | "loss" | "none";

export const RESULT_LABELS: Record<MatchResult, string> = {
  win: "勝",
  draw: "分",
  loss: "負",
  none: "未実施",
};

export type ClubMatchRow = {
  match: Match;
  isHome: boolean;
  opponent: Club | undefined;
  goalsFor: number | null;
  goalsAgainst: number | null;
  result: MatchResult;
  /** その節終了時点の累積勝ち点・順位。まだ消化していない節は null */
  points: number | null;
  rank: number | null;
};

/** クラブの全試合を節の順に並べ、結果と節終了時点の勝ち点・順位を付ける（spec 4 章 画面 3） */
export function clubMatchRows(data: SeasonData, clubId: string): ClubMatchRow[] {
  const progress = computeProgress(data);
  const clubsById = new Map(data.clubs.map((c) => [c.clubId, c]));

  return data.matches
    .filter((m) => m.homeClubId === clubId || m.awayClubId === clubId)
    .sort((a, b) => a.round - b.round || a.kickoff.localeCompare(b.kickoff))
    .map((match) => {
      const isHome = match.homeClubId === clubId;
      const finished = match.status === "finished";
      const goalsFor = finished ? (isHome ? match.homeScore : match.awayScore) : null;
      const goalsAgainst = finished ? (isHome ? match.awayScore : match.homeScore) : null;
      const standing = progress[match.round - 1]?.find((r) => r.clubId === clubId);
      return {
        match,
        isHome,
        opponent: clubsById.get(isHome ? match.awayClubId : match.homeClubId),
        goalsFor,
        goalsAgainst,
        result: toResult(goalsFor, goalsAgainst),
        points: standing?.points ?? null,
        rank: standing?.rank ?? null,
      };
    });
}

function toResult(goalsFor: number | null, goalsAgainst: number | null): MatchResult {
  if (goalsFor === null || goalsAgainst === null) return "none";
  if (goalsFor > goalsAgainst) return "win";
  return goalsFor === goalsAgainst ? "draw" : "loss";
}

const kickoffFormat = new Intl.DateTimeFormat("ja-JP", {
  timeZone: "Asia/Tokyo",
  month: "numeric",
  day: "numeric",
  weekday: "short",
  hour: "2-digit",
  minute: "2-digit",
});

/** キックオフ（UTC）を JST で表示する */
export function formatKickoff(kickoff: string): string {
  return kickoffFormat.format(new Date(kickoff));
}

const updatedAtFormat = new Intl.DateTimeFormat("ja-JP", {
  timeZone: "Asia/Tokyo",
  year: "numeric",
  month: "numeric",
  day: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

export function formatUpdatedAt(updatedAt: string): string {
  return updatedAtFormat.format(new Date(updatedAt));
}
