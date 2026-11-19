import { parseFavorites } from "./favorites";
import type { Category } from "./types";

/**
 * トップページ `/` の行き先（spec 4 章「トップページ」）。お気に入りを登録順に見て、
 * 現行シーズンのいずれかのカテゴリにいる最初のクラブのカテゴリの画面 1。無ければ `/j1`
 */
export function homeDestination(
  favoritesRaw: string | null,
  currentCategories: Readonly<Record<string, Category>>,
): string {
  for (const clubId of parseFavorites(favoritesRaw)) {
    const category = Object.hasOwn(currentCategories, clubId) ? currentCategories[clubId] : undefined;
    if (category) return `/${category}`;
  }
  return "/j1";
}
