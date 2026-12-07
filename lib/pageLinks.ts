// カテゴリタブ・シーズン選択の行き先（spec 4 章 画面 1「操作と結果」。AC138）。
// ほかのカテゴリ・シーズンにも同じページがあればそのページへ、無ければ推移グラフのページへ。
// データを読むのでサーバー側で決め、URL だけをブラウザへ渡す
import { getAnySeason } from "./data";
import { availablePages } from "./sections";
import { categoriesOf, pagePath, SEASONS, type CategoryPage } from "./seasons";
import type { Category } from "./types";

/** そのシーズン・カテゴリに同じページがあればそのページ、無ければ推移グラフのページ */
export function samePage(page: CategoryPage, season: string, category: Category): CategoryPage {
  const data = getAnySeason(season, category);
  return data !== undefined && availablePages(data).includes(page) ? page : "category";
}

export function samePagePath(page: CategoryPage, season: string, category: Category): string {
  return pagePath(samePage(page, season, category), season, category);
}

/** カテゴリタブ：同じシーズンの各カテゴリの、同じページ（クエリなし）と、そのページの種類 */
export function categorySwitchHrefs(page: CategoryPage, season: string): { category: Category; href: string; page: CategoryPage }[] {
  return categoriesOf(season).map((category) => {
    const dest = samePage(page, season, category);
    return { category, href: pagePath(dest, season, category), page: dest };
  });
}

/** シーズン選択：各シーズンの同じカテゴリ（無ければ J1）の、同じページ（クエリなし） */
export function seasonSwitchHrefs(page: CategoryPage, category: Category): Record<string, string> {
  return Object.fromEntries(
    SEASONS.map((season) => [season, samePagePath(page, season, categoriesOf(season).includes(category) ? category : "j1")]),
  );
}
