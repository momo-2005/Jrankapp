// docs/spec.md 6 章「データモデル」をそのまま型にしたもの

export const CATEGORIES = ["j1", "j2", "j3"] as const;
export type Category = (typeof CATEGORIES)[number];

export type Club = {
  clubId: string;
  sourceTeamId: string;
  category: Category;
  name: string;
  shortName: string;
  color: string;
  /** エンブレム画像の URL。無いクラブは省略（spec 5.3 のスクリプトが書き込む） */
  badgeUrl?: string;
};

/** data/clubs.json の 1 行。category は現行シーズンの所属で、現行シーズンにいないクラブは省略（spec 6 章） */
export type ClubEntry = Omit<Club, "category"> & { category?: Category };

export type MatchStatus = "scheduled" | "finished" | "postponed";

export type Match = {
  matchId: string;
  round: number;
  kickoff: string;
  homeClubId: string;
  awayClubId: string;
  status: MatchStatus;
  homeScore: number | null;
  awayScore: number | null;
};

export type SeasonData = {
  season: string;
  category: Category;
  totalRounds: number;
  updatedAt: string;
  clubs: Club[];
  matches: Match[];
};

export type StandingRow = {
  rank: number;
  clubId: string;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  goalsFor: number;
  goalsAgainst: number;
  goalDiff: number;
  points: number;
};
