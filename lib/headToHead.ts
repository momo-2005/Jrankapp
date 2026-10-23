import type { Category, SeasonData } from "./types";

/** あるクラブの、終わった 1 試合（自クラブから見た値）。全シーズン・全カテゴリから集める */
export type HistoryMatch = {
  matchId: string;
  season: string;
  category: Category;
  round: number;
  kickoff: string;
  opponentId: string;
  isHome: boolean;
  goalsFor: number;
  goalsAgainst: number;
};

/** そのクラブの、全シーズン・全カテゴリの finished の試合（spec 4 章 画面 3「対戦成績」） */
export function clubHistory(seasons: readonly SeasonData[], clubId: string): HistoryMatch[] {
  return seasons.flatMap((data) =>
    data.matches.flatMap((m) => {
      if (m.status !== "finished" || m.homeScore === null || m.awayScore === null) return [];
      if (m.homeClubId !== clubId && m.awayClubId !== clubId) return [];
      const isHome = m.homeClubId === clubId;
      return [
        {
          matchId: m.matchId,
          season: data.season,
          category: data.category,
          round: m.round,
          kickoff: m.kickoff,
          opponentId: isHome ? m.awayClubId : m.homeClubId,
          isHome,
          goalsFor: isHome ? m.homeScore : m.awayScore,
          goalsAgainst: isHome ? m.awayScore : m.homeScore,
        },
      ];
    }),
  );
}

export type HeadToHead = {
  played: number;
  won: number;
  drawn: number;
  lost: number;
  goalsFor: number;
  goalsAgainst: number;
  /** 新しい順（キックオフの遅い順） */
  matches: HistoryMatch[];
};

/** 相手との通算成績と試合一覧 */
export function headToHead(history: readonly HistoryMatch[], opponentId: string): HeadToHead {
  const matches = history
    .filter((m) => m.opponentId === opponentId)
    .sort((a, b) => Date.parse(b.kickoff) - Date.parse(a.kickoff));
  return {
    played: matches.length,
    won: matches.filter((m) => m.goalsFor > m.goalsAgainst).length,
    drawn: matches.filter((m) => m.goalsFor === m.goalsAgainst).length,
    lost: matches.filter((m) => m.goalsFor < m.goalsAgainst).length,
    goalsFor: matches.reduce((sum, m) => sum + m.goalsFor, 0),
    goalsAgainst: matches.reduce((sum, m) => sum + m.goalsAgainst, 0),
    matches,
  };
}
