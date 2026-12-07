import type { ClubMatchRow } from "./clubDetail";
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

/** 順位表の種類：全体 / ホーム / アウェイ / 直近 5 試合（spec 5.2） */
export const STANDINGS_TABLES = ["all", "home", "away", "form"] as const;
export type StandingsTableKind = (typeof STANDINGS_TABLES)[number];

/** 直近 5 試合の表で数える試合数 */
const FORM_MATCHES = 5;

/** キックオフの遅い順（同じなら matchId の大きい方が先） */
function byKickoffDesc(a: Match, b: Match): number {
  const diff = Date.parse(b.kickoff) - Date.parse(a.kickoff);
  return diff || (a.matchId < b.matchId ? 1 : a.matchId > b.matchId ? -1 : 0);
}

/** 第 round 節終了時点の順位表（spec 5.2） */
export function computeStandings(
  data: SeasonData,
  round: number,
  table: StandingsTableKind = "all",
): StandingRow[] {
  const tallies = new Map<string, Tally>(
    data.clubs.map((club) => [club.clubId, emptyTally(club.clubId)]),
  );
  const counted = data.matches.filter((match) => isCounted(match, round));
  // 直近 5 試合：クラブごとに、キックオフの遅い 5 試合だけを数える
  const formMatches = new Map<string, Set<string>>();
  if (table === "form") {
    const latestFirst = [...counted].sort(byKickoffDesc);
    for (const clubId of tallies.keys()) {
      const own = latestFirst.filter((m) => m.homeClubId === clubId || m.awayClubId === clubId);
      formMatches.set(clubId, new Set(own.slice(0, FORM_MATCHES).map((m) => m.matchId)));
    }
  }
  const countsFor = (match: CountedMatch, clubId: string, side: "home" | "away") =>
    table === "all" ||
    table === side ||
    (table === "form" && (formMatches.get(clubId)?.has(match.matchId) ?? false));

  for (const match of counted) {
    const home = tallies.get(match.homeClubId);
    const away = tallies.get(match.awayClubId);
    if (!home || !away) continue;
    if (countsFor(match, match.homeClubId, "home")) addResult(home, match.homeScore, match.awayScore);
    if (countsFor(match, match.awayClubId, "away")) addResult(away, match.awayScore, match.homeScore);
  }

  const sorted = [...tallies.values()].sort(compareTallies);
  const ordered = table === "all" ? applyHeadToHead(sorted, counted) : sorted;
  return ordered.map((tally, index) => ({ rank: index + 1, ...tally }));
}

/** 勝ち点 → 得失点差 → 総得点（いずれも多い順）→ clubId の昇順（spec 5.2-2-3 の ①〜③・⑤） */
function compareTallies(a: Tally, b: Tally): number {
  return compareRecord(a, b) || compareClubId(a, b);
}

function compareRecord(a: Tally, b: Tally): number {
  return b.points - a.points || b.goalDiff - a.goalDiff || b.goalsFor - a.goalsFor;
}

function compareClubId(a: { clubId: string }, b: { clubId: string }): number {
  return a.clubId < b.clubId ? -1 : a.clubId > b.clubId ? 1 : 0;
}

/**
 * ④ 当該クラブ間の対戦成績（spec 5.2-2-3）。①〜③が同じクラブの組ごとに、その組どうしの
 * 試合だけで勝ち点 → 得失点差 → 総得点を数えて並べ直す。組の全クラブで 1 回だけ数え、
 * それでも同じなら ⑤ clubId の昇順
 */
function applyHeadToHead(sorted: Tally[], counted: CountedMatch[]): Tally[] {
  const result: Tally[] = [];
  let start = 0;
  while (start < sorted.length) {
    let end = start + 1;
    while (end < sorted.length && compareRecord(sorted[start], sorted[end]) === 0) end += 1;
    const group = sorted.slice(start, end);
    if (group.length < 2) {
      result.push(...group);
    } else {
      const ids = new Set(group.map((t) => t.clubId));
      const mini = new Map(group.map((t) => [t.clubId, emptyTally(t.clubId)]));
      for (const match of counted) {
        if (!ids.has(match.homeClubId) || !ids.has(match.awayClubId)) continue;
        addResult(mini.get(match.homeClubId)!, match.homeScore, match.awayScore);
        addResult(mini.get(match.awayClubId)!, match.awayScore, match.homeScore);
      }
      result.push(
        ...[...group].sort(
          (a, b) => compareRecord(mini.get(a.clubId)!, mini.get(b.clubId)!) || compareClubId(a, b),
        ),
      );
    }
    start = end;
  }
  return result;
}

/** finished の試合がある最大の round。1 試合も無ければ 0 */
export function lastPlayedRound(data: SeasonData): number {
  return data.matches.reduce(
    (max, match) => (match.status === "finished" ? Math.max(max, match.round) : max),
    0,
  );
}

/** 第 1 節〜消化済みの最大節 それぞれの順位表。index 0 が第 1 節 */
export function computeProgress(data: SeasonData, table: StandingsTableKind = "all"): StandingRow[][] {
  const last = lastPlayedRound(data);
  return Array.from({ length: last }, (_, i) => computeStandings(data, i + 1, table));
}

export type FormResult = "win" | "draw" | "loss";

/**
 * 順位表の「直近 5 試合」の列（spec 4 章 画面 2）。第 round 節までの finished の試合のうち、
 * キックオフの遅い 5 試合を古い順に並べる。home / away はその会場の試合だけから選ぶ
 */
export function recentFormByClub(
  data: SeasonData,
  round: number,
  table: StandingsTableKind = "all",
): Map<string, FormResult[]> {
  const matches = recentMatchesByClub(data, round, table);
  return new Map([...matches].map(([clubId, rows]) => [clubId, rows.map((row) => row.result as FormResult)]));
}

/**
 * recentFormByClub と同じ選び方の試合を、吹き出し用に相手・スコアつきで返す（spec 4 章 画面 2「吹き出し」。AC154）。
 * 古い順。累積勝ち点・順位は使わないので null
 */
export function recentMatchesByClub(
  data: SeasonData,
  round: number,
  table: StandingsTableKind = "all",
): Map<string, ClubMatchRow[]> {
  const clubsById = new Map(data.clubs.map((c) => [c.clubId, c]));
  const recent = new Map<string, ClubMatchRow[]>(data.clubs.map((c) => [c.clubId, []]));
  const latestFirst = data.matches.filter((m) => isCounted(m, round)).sort(byKickoffDesc);
  const push = (match: CountedMatch, isHome: boolean) => {
    const list = recent.get(isHome ? match.homeClubId : match.awayClubId);
    if (!list || list.length >= FORM_MATCHES) return;
    const goalsFor = isHome ? match.homeScore : match.awayScore;
    const goalsAgainst = isHome ? match.awayScore : match.homeScore;
    list.push({
      match,
      isHome,
      opponent: clubsById.get(isHome ? match.awayClubId : match.homeClubId),
      goalsFor,
      goalsAgainst,
      result: goalsFor > goalsAgainst ? "win" : goalsFor === goalsAgainst ? "draw" : "loss",
      points: null,
      rank: null,
    });
  };
  for (const match of latestFirst) {
    if (table !== "away") push(match, true);
    if (table !== "home") push(match, false);
  }
  for (const list of recent.values()) list.reverse();
  return recent;
}

/** 平均勝ち点（小数 2 桁）。試合数 0 なら — */
export function pointsPerGameLabel(row: Pick<StandingRow, "points" | "played">): string {
  return row.played === 0 ? "—" : (row.points / row.played).toFixed(2);
}

/** 前節比：↑2（上昇）/ ↓1（下降）/ –（変化なし・第 1 節） */
export function rankChangeLabel(previous: number | undefined, current: number): string {
  if (previous === undefined || previous === current) return "–";
  return previous > current ? `↑${previous - current}` : `↓${current - previous}`;
}
