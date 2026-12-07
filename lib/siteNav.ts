// ヘッダーのナビゲーション（spec 4 章「全画面共通：ヘッダーのナビゲーション」。AC133）
import { CATEGORIES } from "./types";

export type NavItem = { label: string; href: string };

/** ナビゲーションの項目（この順に並べる）。J1・J2・J3 は現行シーズンの推移グラフのページ */
export const NAV_ITEMS: readonly NavItem[] = [
  { label: "日程・結果", href: "/schedule" },
  ...CATEGORIES.map((category) => ({ label: category.toUpperCase(), href: `/${category}` })),
  { label: "カップ戦", href: "/cups/emperors" },
  { label: "データを比較", href: "/compare" },
];

export const SETTINGS_ITEM: NavItem = { label: "設定", href: "/settings" };

/** その項目が受け持つページか（ちょうどリンク先のページのほかに、カテゴリ・カップ戦の下のページも含む） */
function covers(href: string, path: string): boolean {
  if (href === path) return true;
  const category = CATEGORIES.find((c) => href === `/${c}`);
  // そのカテゴリの画面 1・セクションのページ・画面 3・画面 5（現行・過去のシーズンとも）
  if (category !== undefined) return new RegExp(`^(?:/seasons/[^/]+)?/${category}(?:/|$)`).test(path);
  // 画面 6（どの大会・シーズンでも）
  if (href === "/cups/emperors") return /^\/cups(?:\/|$)/.test(path);
  return false;
}

/**
 * 今いる場所の印（aria-current）。ちょうどリンク先のページなら "page"、その項目の下のページなら "true"、ほかは undefined。
 * パスの末尾の "/" は "/" 自身を除いて取り除いてから比べる
 */
export function navCurrent(href: string, pathname: string): "page" | "true" | undefined {
  const path = pathname.length > 1 ? pathname.replace(/\/+$/, "") || "/" : pathname;
  if (href === path) return "page";
  return covers(href, path) ? "true" : undefined;
}
