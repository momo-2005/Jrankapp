// ホームページ（spec 4 章「トップページ `/`（ホームページ）」）の中身を作る純粋関数。日付は JST の `YYYY-MM-DD`
import { categoryPath } from "./seasons";
import { CATEGORIES, type Category, type Club, type Match, type SeasonData } from "./types";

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

/** その日のホームページの URL（今日ならクエリを付けない） */
export function homeHref(key: string, today: string): string {
  return key === today ? "/" : `/?date=${key}`;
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

const categoryOrder = (c: Category) => CATEGORIES.indexOf(c);
const compareIds = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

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

export type DayGroups = {
  /** お気に入りのクラブが出る試合（一番上に出す） */
  favorites: DayMatchRow[];
  /** 残りの試合。J1 → J2 → J3。試合の無いカテゴリは入らない */
  categories: { category: Category; rows: DayMatchRow[] }[];
};

/** お気に入りの試合を一番上に分け、残りをカテゴリごとにまとめる（同じ試合を 2 回出さない） */
export function groupDayMatches(rows: readonly DayMatchRow[], favorites: ReadonlySet<string>): DayGroups {
  const isFavorite = (r: DayMatchRow) => favorites.has(r.homeClubId) || favorites.has(r.awayClubId);
  const rest = rows.filter((r) => !isFavorite(r));
  return {
    favorites: rows.filter(isFavorite),
    categories: CATEGORIES.flatMap((category) => {
      const inCategory = rest.filter((r) => r.category === category);
      return inCategory.length > 0 ? [{ category, rows: inCategory }] : [];
    }),
  };
}

/** 試合の一覧のスコア欄：`finished` はスコア、それ以外は「vs」 */
export function dayScoreLabel(row: Pick<DayMatchRow, "status" | "homeScore" | "awayScore">): string {
  return row.status === "finished" ? `${row.homeScore}–${row.awayScore}` : "vs";
}

/** 試合のある日（延期でない試合がある JST の日付）。古い順・重複なし */
export function matchDates(seasons: readonly SeasonData[]): string[] {
  const dates = new Set<string>();
  for (const data of seasons) {
    for (const m of data.matches) {
      if (m.status !== "postponed") dates.add(jstDateKey(new Date(m.kickoff)));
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
