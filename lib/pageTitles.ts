import { CATEGORY_LABELS } from "./config";
import { seasonLabel } from "./seasons";
import type { Category } from "./types";

/**
 * 画面 1・3 のページのタイトル（spec 4 章 画面 1・画面 3「ページのタイトル」。AC125）。
 * 検索結果で切れにくい前半に「勝ち点・順位推移」を置き、現行シーズンにもシーズン表記を付ける
 */

/** 画面 1：「J1 勝ち点・順位推移 2026–27｜Jリーグ｜TableTrace」 */
export function categoryTitle(season: string, category: Category): string {
  return `${CATEGORY_LABELS[category]} 勝ち点・順位推移 ${seasonLabel(season)}｜Jリーグ｜TableTrace`;
}

/** 画面 3：「浦和レッズ 勝ち点・順位推移 2026–27（J1）｜TableTrace」 */
export function clubTitle(clubName: string, season: string, category: Category): string {
  return `${clubName} 勝ち点・順位推移 ${seasonLabel(season)}（${CATEGORY_LABELS[category]}）｜TableTrace`;
}
