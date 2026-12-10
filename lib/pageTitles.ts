import { CATEGORY_LABELS } from "./config";
import { seasonLabel, type CategoryPage } from "./seasons";
import type { Category } from "./types";

/**
 * 画面 1・3 のページのタイトル（spec 4 章 画面 1・画面 3「ページのタイトル」。AC125）。
 * 検索結果で切れにくい前半に「勝ち点推移グラフ・順位推移」を置き、現行シーズンにもシーズン表記を付ける。
 * 「勝ち点推移グラフ」での検索に一続きの言葉で一致させる（AC159）
 */

/** セクションのページのタイトル用の名前（spec 4 章「画面 1：セクションのページ」。AC136） */
const PAGE_TITLE_NAMES: Record<CategoryPage, string> = {
  category: "勝ち点推移グラフ・順位推移",
  standings: "順位表",
  matches: "試合結果・日程",
  "attack-defense": "得点・失点",
  results: "対戦表",
};

/** セクションのページ：「J3 順位表 2026–27｜Jリーグ｜TableTrace」 */
export function sectionPageTitle(page: CategoryPage, season: string, category: Category): string {
  return `${CATEGORY_LABELS[category]} ${PAGE_TITLE_NAMES[page]} ${seasonLabel(season)}｜Jリーグ｜TableTrace`;
}

/** 画面 1：「J1 勝ち点推移グラフ・順位推移 2026–27｜Jリーグ｜TableTrace」 */
export function categoryTitle(season: string, category: Category): string {
  return sectionPageTitle("category", season, category);
}

/** 画面 3：「浦和レッズ 勝ち点推移グラフ・順位推移 2026–27（J1）｜TableTrace」 */
export function clubTitle(clubName: string, season: string, category: Category): string {
  return `${clubName} 勝ち点推移グラフ・順位推移 ${seasonLabel(season)}（${CATEGORY_LABELS[category]}）｜TableTrace`;
}
