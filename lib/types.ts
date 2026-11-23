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

// カップ戦（spec 6 章 CupData / CupTeam / CupMatch）
export const CUP_IDS = ["emperors", "levain", "acle", "acl2"] as const;
export type CupId = (typeof CUP_IDS)[number];

export type DecidedBy = "regular" | "extraTime" | "penalties";

export type CupTeam = {
  /** TheSportsDB の idTeam */
  teamId: string;
  /** データ元の名前（英語） */
  name: string;
  /** data/clubs.json に同じ sourceTeamId があるときだけ */
  clubId?: string;
};

export type CupMatch = {
  matchId: string;
  /** データ元の intRound（ラウンドの種類。0 以上の整数） */
  round: number;
  kickoff: string;
  homeTeamId: string;
  awayTeamId: string;
  status: MatchStatus;
  homeScore: number | null;
  awayScore: number | null;
  /** finished のときは 3 つのどれか、それ以外は null */
  decidedBy: DecidedBy | null;
};

export type CupData = {
  cup: CupId;
  season: string;
  updatedAt: string;
  teams: CupTeam[];
  matches: CupMatch[];
};
