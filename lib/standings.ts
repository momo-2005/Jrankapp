import type { Match, SeasonData, StandingRow } from "./types";

const POINTS_WIN = 3;
const POINTS_DRAW = 1;

type Tally = Omit<StandingRow, "rank">;

function emptyTally(clubId: string): Tally {
  return {
    clubId,
    played: 0,
    won: 0,
    drawn: 0,
    lost: 0,
    goalsFor: 0,
    goalsAgainst: 0,
    goalDiff: 0,
    points: 0,
  };
}

function addResult(tally: Tally, scored: number, conceded: number): void {
  tally.played += 1;
  tally.goalsFor += scored;
  tally.goalsAgainst += conceded;
  tally.goalDiff = tally.goalsFor - tally.goalsAgainst;
  if (scored > conceded) {
    tally.won += 1;
    tally.points += POINTS_WIN;
  } else if (scored === conceded) {
    tally.drawn += 1;
    tally.points += POINTS_DRAW;
  } else {
    tally.lost += 1;
  }
}

type CountedMatch = Match & { homeScore: number; awayScore: number };

/** 集計の対象になる試合か（spec 5.2-2-1） */
function isCounted(match: Match, round: number): match is CountedMatch {
  return (
    match.round <= round &&
    match.status === "finished" &&
    match.homeScore !== null &&
    match.awayScore !== null
  );
}

/** 第 round 節終了時点の順位表（spec 5.2） */
export function computeStandings(data: SeasonData, round: number): StandingRow[] {
  const tallies = new Map<string, Tally>(
    data.clubs.map((club) => [club.clubId, emptyTally(club.clubId)]),
  );

  for (const match of data.matches) {
    if (!isCounted(match, round)) continue;
    const home = tallies.get(match.homeClubId);
    const away = tallies.get(match.awayClubId);
    if (!home || !away) continue;
    addResult(home, match.homeScore, match.awayScore);
    addResult(away, match.awayScore, match.homeScore);
  }

  return [...tallies.values()]
    .sort(compareTallies)
    .map((tally, index) => ({ rank: index + 1, ...tally }));
}

/** 勝ち点 → 得失点差 → 総得点（いずれも多い順）→ clubId の昇順（spec 5.2-2-3） */
function compareTallies(a: Tally, b: Tally): number {
  return (
    b.points - a.points ||
    b.goalDiff - a.goalDiff ||
    b.goalsFor - a.goalsFor ||
    (a.clubId < b.clubId ? -1 : a.clubId > b.clubId ? 1 : 0)
  );
}

/** finished の試合がある最大の round。1 試合も無ければ 0 */
export function lastPlayedRound(data: SeasonData): number {
  return data.matches.reduce(
    (max, match) => (match.status === "finished" ? Math.max(max, match.round) : max),
    0,
  );
}

/** 第 1 節〜消化済みの最大節 それぞれの順位表。index 0 が第 1 節 */
export function computeProgress(data: SeasonData): StandingRow[][] {
  const last = lastPlayedRound(data);
  return Array.from({ length: last }, (_, i) => computeStandings(data, i + 1));
}

/** 前節比：↑2（上昇）/ ↓1（下降）/ –（変化なし・第 1 節） */
export function rankChangeLabel(previous: number | undefined, current: number): string {
  if (previous === undefined || previous === current) return "–";
  return previous > current ? `↑${previous - current}` : `↓${current - previous}`;
}
