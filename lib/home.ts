// ホームページ（spec 4 章「トップページ `/`（ホームページ）」）の中身を作る純粋関数。日付は JST の `YYYY-MM-DD`
import { compareCupRounds, cupRoundLabel, CUPS } from "./cups";
import { cupScore, cupTeamView, seasonStartYear, type CupTeamView } from "./cupView";
import { categoryPath, clubPath } from "./seasons";
import {
  CATEGORIES,
  CUP_IDS,
  type Category,
  type Club,
  type ClubEntry,
  type CupData,
  type CupId,
  type CupMatch,
  type Match,
  type SeasonData,
} from "./types";

const jstDate = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Tokyo",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/** 日本時間の日付（`2026-11-20`） */
export function jstDateKey(date: Date): string {
  return jstDate.format(date);
}

const DATE_KEY = /^(\d{4})-(\d{2})-(\d{2})$/;

/** `YYYY-MM-DD` → [年, 月, 日]。形が違う・実在しない日付なら null */
export function parseDateKey(key: string): [number, number, number] | null {
  const m = DATE_KEY.exec(key);
  if (!m) return null;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const date = new Date(Date.UTC(y, mo - 1, d));
  if (date.getUTCFullYear() !== y || date.getUTCMonth() !== mo - 1 || date.getUTCDate() !== d) return null;
  return [y, mo, d];
}

/** [年, 月, 日] → `YYYY-MM-DD` */
export function toDateKey(y: number, mo: number, d: number): string {
  return `${String(y).padStart(4, "0")}-${String(mo).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

/** 選べる年（前後の日も 4 桁の年に収まるように端を切る） */
const MIN_YEAR = 2000;
const MAX_YEAR = 2099;

/** クエリの `date` → 選んでいる日。無い・形が違う・実在しない日付・年が 2000〜2099 の外は今日 */
export function selectedDateKey(param: string | string[] | undefined, today: string): string {
  const value = Array.isArray(param) ? param[0] : param;
  const parsed = value === undefined ? null : parseDateKey(value);
  return parsed && parsed[0] >= MIN_YEAR && parsed[0] <= MAX_YEAR ? value! : today;
}

/** n 日後（負なら前）の日付。月・年もまたぐ */
export function addDays(key: string, n: number): string {
  const [y, mo, d] = parseDateKey(key)!;
  const date = new Date(Date.UTC(y, mo - 1, d + n));
  return toDateKey(date.getUTCFullYear(), date.getUTCMonth() + 1, date.getUTCDate());
}

const WEEKDAYS = ["日", "月", "火", "水", "木", "金", "土"] as const;

/** その日の曜日（0＝日曜） */
export function weekdayOf(key: string): number {
  const [y, mo, d] = parseDateKey(key)!;
  return new Date(Date.UTC(y, mo - 1, d)).getUTCDay();
}

/** `11/20(金)` */
export function formatDayShort(key: string): string {
  const [, mo, d] = parseDateKey(key)!;
  return `${mo}/${d}(${WEEKDAYS[weekdayOf(key)]})`;
}

/** `2026/11/20(金)` */
export function formatDayLong(key: string): string {
  const [y] = parseDateKey(key)!;
  return `${y}/${formatDayShort(key)}`;
}

/** 日程・結果のページ（spec 4 章「日程・結果 `/schedule`」。AC145） */
export const SCHEDULE_PATH = "/schedule";

/** その日の日程・結果のページの URL（今日ならクエリを付けない） */
export function homeHref(key: string, today: string): string {
  return key === today ? SCHEDULE_PATH : `${SCHEDULE_PATH}?date=${key}`;
}

const kickoffTime = new Intl.DateTimeFormat("ja-JP", {
  timeZone: "Asia/Tokyo",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

/** 試合の一覧の日時の列（`19:00`） */
export function formatKickoffTime(kickoff: string): string {
  return kickoffTime.format(new Date(kickoff));
}

/** 試合の一覧の 1 行（ブラウザに送るのはこれだけ） */
export type DayMatchRow = {
  matchId: string;
  category: Category;
  /** そのシーズン・カテゴリの画面 1 の URL（クラブの画面 3 へのリンクの土台） */
  basePath: string;
  kickoff: string;
  status: Match["status"];
  homeScore: number | null;
  awayScore: number | null;
  homeClubId: string;
  awayClubId: string;
  /** clubs に無いクラブなら undefined */
  home: Club | undefined;
  away: Club | undefined;
};

/** 試合の一覧のカップ戦の 1 行（spec 4 章 ホームページ「カップ戦の試合」。AC130） */
export type DayCupRow = {
  matchId: string;
  cup: CupId;
  round: number;
  kickoff: string;
  status: CupMatch["status"];
  /** スコア・「vs」 */
  scoreText: string;
  tag: "延長" | "PK" | null;
  /** J クラブは名前・色・リンク先（対応するリーグのシーズンの画面 3。いなければ null）。ほかは英語名でリンク無し */
  home: CupTeamView;
  away: CupTeamView;
};

export type DayRow = DayMatchRow | DayCupRow;

export const isCupRow = (row: DayRow): row is DayCupRow => "cup" in row;

const categoryOrder = (c: Category) => CATEGORIES.indexOf(c);
const compareIds = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

/** お気に入りのまとまりの並び：J1 → J2 → J3 → 天皇杯 → ルヴァン → ACLE → ACL2 */
const competitionOrder = (row: DayRow) =>
  isCupRow(row) ? CATEGORIES.length + CUP_IDS.indexOf(row.cup) : categoryOrder(row.category);
/** ホームの clubId（カップ戦で J クラブでないホームは teamId） */
const homeKey = (row: DayRow) => (isCupRow(row) ? (row.home.club?.clubId ?? row.home.teamId) : row.homeClubId);

/** お気に入りのまとまり：キックオフの早い順 → 大会・カテゴリの順 → ホームの clubId 順 */
function compareDayRows(a: DayRow, b: DayRow): number {
  return (
    Date.parse(a.kickoff) - Date.parse(b.kickoff) ||
    competitionOrder(a) - competitionOrder(b) ||
    compareIds(homeKey(a), homeKey(b))
  );
}

/** キックオフの早い順 → J1・J2・J3 の順 → ホームの clubId 順 */
export function compareRows(a: DayMatchRow, b: DayMatchRow): number {
  return (
    Date.parse(a.kickoff) - Date.parse(b.kickoff) ||
    categoryOrder(a.category) - categoryOrder(b.category) ||
    compareIds(a.homeClubId, b.homeClubId)
  );
}

/** キックオフがその日（JST）の、延期でない試合（全シーズン・全カテゴリ） */
export function dayMatches(seasons: readonly SeasonData[], key: string): DayMatchRow[] {
  return seasons
    .flatMap((data) => {
      const clubs = new Map(data.clubs.map((c) => [c.clubId, c]));
      const basePath = categoryPath(data.season, data.category);
      return data.matches
        .filter((m) => m.status !== "postponed" && jstDateKey(new Date(m.kickoff)) === key)
        .map(
          (m): DayMatchRow => ({
            matchId: m.matchId,
            category: data.category,
            basePath,
            kickoff: m.kickoff,
            status: m.status,
            homeScore: m.homeScore,
            awayScore: m.awayScore,
            homeClubId: m.homeClubId,
            awayClubId: m.awayClubId,
            home: clubs.get(m.homeClubId),
            away: clubs.get(m.awayClubId),
          }),
        );
    })
    .sort(compareRows);
}

/** カップ戦の試合のうち、ホームページに出すもの：延期でなく、ホームかアウェイが J クラブ（clubId あり） */
function isListedCupMatch(match: CupMatch, teams: ReadonlyMap<string, { clubId?: string }>): boolean {
  return (
    match.status !== "postponed" &&
    (teams.get(match.homeTeamId)?.clubId !== undefined || teams.get(match.awayTeamId)?.clubId !== undefined)
  );
}

/**
 * キックオフがその日（JST）の、ホームページに出すカップ戦の試合（全大会・全シーズン。AC130）。
 * J クラブのリンク先は、その大会・シーズンと始まりの年が同じリーグのシーズンの画面 3（いなければリンクにしない）。
 * キックオフの早い順（同じなら matchId 順）
 */
export function dayCupMatches(
  cups: readonly CupData[],
  seasons: readonly SeasonData[],
  clubs: ReadonlyMap<string, ClubEntry>,
  key: string,
): DayCupRow[] {
  // 始まりの年 → clubId → そのシーズン・カテゴリの画面 3
  const leagueClubs = new Map<number, Map<string, string>>();
  for (const data of seasons) {
    const year = seasonStartYear(data.season);
    const byClub = leagueClubs.get(year) ?? new Map<string, string>();
    for (const c of data.clubs) byClub.set(c.clubId, clubPath(data.season, data.category, c.clubId));
    leagueClubs.set(year, byClub);
  }

  return cups
    .flatMap((data) => {
      const teams = new Map(data.teams.map((t) => [t.teamId, t]));
      const hrefs = leagueClubs.get(seasonStartYear(data.season));
      const view = (teamId: string): CupTeamView => {
        const team = teams.get(teamId);
        const base = cupTeamView(team, teamId, clubs);
        const href = base.club && team?.clubId ? (hrefs?.get(team.clubId) ?? null) : null;
        return { ...base, href };
      };
      return data.matches
        .filter((m) => isListedCupMatch(m, teams) && jstDateKey(new Date(m.kickoff)) === key)
        .map((m): DayCupRow => {
          const score = cupScore(m);
          return {
            matchId: m.matchId,
            cup: data.cup,
            round: m.round,
            kickoff: m.kickoff,
            status: m.status,
            scoreText: score.text,
            tag: score.tag,
            home: view(m.homeTeamId),
            away: view(m.awayTeamId),
          };
        });
    })
    .sort((a, b) => Date.parse(a.kickoff) - Date.parse(b.kickoff) || compareIds(a.matchId, b.matchId));
}

/** カップ戦の小見出し「{大会の画面の名前} {ラウンドの名前}」 */
export function cupGroupLabel(cup: CupId, round: number): string {
  return `${CUPS[cup].label} ${cupRoundLabel(cup, round)}`;
}

export type DayGroups = {
  /** お気に入りのクラブが出る試合（一番上に出す）。リーグ戦・カップ戦が混ざる */
  favorites: DayRow[];
  /** 残りのリーグ戦。J1 → J2 → J3。試合の無いカテゴリは入らない */
  categories: { category: Category; rows: DayMatchRow[] }[];
  /** 残りのカップ戦。大会の順 → ラウンドの並び順。試合の無い組は入らない */
  cups: { cup: CupId; round: number; label: string; rows: DayCupRow[] }[];
};

/** お気に入りの試合を一番上に分け、残りをカテゴリ・大会とラウンドごとにまとめる（同じ試合を 2 回出さない） */
export function groupDayMatches(
  rows: readonly DayMatchRow[],
  favorites: ReadonlySet<string>,
  cupRows: readonly DayCupRow[] = [],
): DayGroups {
  const isFavorite = (r: DayMatchRow) => favorites.has(r.homeClubId) || favorites.has(r.awayClubId);
  const isFavoriteCup = (r: DayCupRow) =>
    [r.home, r.away].some((t) => t.club !== undefined && favorites.has(t.club.clubId));
  const rest = rows.filter((r) => !isFavorite(r));
  const restCups = cupRows.filter((r) => !isFavoriteCup(r));

  const cupGroups = new Map<string, DayGroups["cups"][number]>();
  for (const row of restCups) {
    const id = `${row.cup}:${row.round}`;
    const group = cupGroups.get(id) ?? { cup: row.cup, round: row.round, label: cupGroupLabel(row.cup, row.round), rows: [] };
    group.rows.push(row);
    cupGroups.set(id, group);
  }

  return {
    favorites: [...rows.filter(isFavorite), ...cupRows.filter(isFavoriteCup)].sort(compareDayRows),
    categories: CATEGORIES.flatMap((category) => {
      const inCategory = rest.filter((r) => r.category === category);
      return inCategory.length > 0 ? [{ category, rows: inCategory }] : [];
    }),
    cups: [...cupGroups.values()].sort(
      (a, b) => CUP_IDS.indexOf(a.cup) - CUP_IDS.indexOf(b.cup) || compareCupRounds(a.round, b.round),
    ),
  };
}

/** 試合の一覧のスコア欄：`finished` はスコア、それ以外は「vs」 */
export function dayScoreLabel(row: Pick<DayMatchRow, "status" | "homeScore" | "awayScore">): string {
  return row.status === "finished" ? `${row.homeScore}–${row.awayScore}` : "vs";
}

/**
 * 試合のある日（延期でない試合がある JST の日付）。古い順・重複なし。
 * カップ戦は、試合の一覧に出すもの（延期でなく J クラブが出る試合）がある日だけ入れる（AC131）
 */
export function matchDates(seasons: readonly SeasonData[], cups: readonly CupData[] = []): string[] {
  const dates = new Set<string>();
  for (const data of seasons) {
    for (const m of data.matches) {
      if (m.status !== "postponed") dates.add(jstDateKey(new Date(m.kickoff)));
    }
  }
  for (const data of cups) {
    const teams = new Map(data.teams.map((t) => [t.teamId, t]));
    for (const m of data.matches) {
      if (isListedCupMatch(m, teams)) dates.add(jstDateKey(new Date(m.kickoff)));
    }
  }
  return [...dates].sort();
}

/** 月を [年, 月] で表し、n か月動かす */
export function addMonths([y, mo]: readonly [number, number], n: number): [number, number] {
  const index = y * 12 + (mo - 1) + n;
  return [Math.floor(index / 12), (index % 12) + 1];
}

/** カレンダーの格子：先頭の空き（日曜始まり）と、その月の日付 */
export function monthCells(y: number, mo: number): (string | null)[] {
  const first = toDateKey(y, mo, 1);
  const days = new Date(Date.UTC(y, mo, 0)).getUTCDate();
  return [
    ...Array.from({ length: weekdayOf(first) }, () => null),
    ...Array.from({ length: days }, (_, i) => toDateKey(y, mo, i + 1)),
  ];
}
