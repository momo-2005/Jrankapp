// シーズンの一覧・表記・URL（spec 4 章「全画面共通：URL とシーズン」）。データファイルは読まない
import { PAST_SEASONS, SEASON } from "./config";
import { CATEGORIES, type Category } from "./types";

/** 新しい順。先頭が現行シーズン */
export const SEASONS: readonly string[] = [SEASON, ...Object.keys(PAST_SEASONS).sort().reverse()];

/** そのシーズンにあるカテゴリ。知らないシーズンは空 */
export function categoriesOf(season: string): readonly Category[] {
  if (season === SEASON) return CATEGORIES;
  return Object.hasOwn(PAST_SEASONS, season) ? PAST_SEASONS[season] : [];
}

/** 画面上の表記：`2025`、`2026–27`（秋春制は終了年の下 2 桁） */
export function seasonLabel(season: string): string {
  const m = /^(\d{4})-\d{2}(\d{2})$/.exec(season);
  return m ? `${m[1]}–${m[2]}` : season;
}

/** 画面 1 の URL。現行シーズンは今までどおり `/[category]` */
export function categoryPath(season: string, category: Category): string {
  return season === SEASON ? `/${category}` : `/seasons/${season}/${category}`;
}

/** 画面 5（対戦表）の URL */
export function resultsPath(season: string, category: Category): string {
  return `${categoryPath(season, category)}/results`;
}

/** カテゴリタブ・シーズン選択の移り先の画面（画面 1 か画面 5） */
export type CategoryPage = "category" | "results";

/** 画面 1 か画面 5 の URL */
export function pagePath(page: CategoryPage, season: string, category: Category): string {
  return page === "results" ? resultsPath(season, category) : categoryPath(season, category);
}

/** 画面 3 の URL */
export function clubPath(season: string, category: Category, clubId: string): string {
  return `${categoryPath(season, category)}/clubs/${clubId}`;
}

/** 前季：シーズン一覧（新しい順）で 1 つ後ろのシーズン。いちばん古いシーズン・知らないシーズンは undefined */
export function previousSeasonOf(season: string): string | undefined {
  const i = SEASONS.indexOf(season);
  return i === -1 ? undefined : SEASONS[i + 1];
}
