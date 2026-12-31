// 1 つのシーズン・カテゴリのページ（spec 4 章「画面 1：セクションのページ」）。
// どのページを置くか・セクションタブの文字・見出しとタイトルの名前をここで決める
import { CATEGORY_LABELS } from "./config";
import { pagePath, seasonLabel, type CategoryPage } from "./seasons";
import { lastPlayedRound } from "./standings";
import type { Category, SeasonData } from "./types";
import { SECTIONS, type Section } from "./viewState";

export const SECTION_LABELS: Record<Section, string> = {
  chart: "推移グラフ",
  standings: "順位表",
  results: "節ごとの試合",
  scatter: "攻撃と守備",
};

/** chart はいつも、results（節ごとの試合）は試合が 1 つでもあるとき、ほかは消化済みの試合があるとき */
export function availableSections(data: SeasonData): Section[] {
  const played = lastPlayedRound(data) > 0;
  const hasMatches = data.matches.length > 0;
  return SECTIONS.filter((s) => s === "chart" || (s === "results" ? hasMatches : played));
}

/** セクション → そのページ */
export const SECTION_PAGES: Record<Section, CategoryPage> = {
  chart: "category",
  standings: "standings",
  results: "matches",
  scatter: "attack-defense",
};

/** セクションタブの文字 */
export const PAGE_TAB_LABELS: Record<CategoryPage, string> = {
  category: "推移グラフ",
  standings: "順位表",
  matches: "節ごとの試合",
  "attack-defense": "攻撃と守備",
  results: "対戦表",
};

/** 画面幅 760px 未満のセクションタブの短い文字（spec「全画面共通：スマホの画面」の短いセクションタブ。AC163） */
export const PAGE_TAB_SHORT_LABELS: Record<CategoryPage, string> = {
  category: "グラフ",
  standings: "順位表",
  matches: "試合",
  "attack-defense": "攻守",
  results: "対戦表",
};

/** 見出し（h1）のカテゴリ・シーズンの後ろの言葉 */
const HEADING_NAMES: Record<CategoryPage, string> = {
  category: "勝ち点・順位推移",
  standings: "順位表",
  matches: "試合結果・日程",
  "attack-defense": "攻撃と守備（得点・失点）",
  results: "対戦表",
};

/** 見出し（h1）：「{カテゴリ} {シーズン表記} {名前}」 */
export function pageHeading(page: CategoryPage, season: string, category: Category): string {
  return `${CATEGORY_LABELS[category]} ${seasonLabel(season)} ${HEADING_NAMES[page]}`;
}

/**
 * そのシーズン・カテゴリに置くページ（セクションタブの並び）。
 * 推移グラフ・対戦表はいつも、ほかはセクションを出す条件（availableSections）を満たすときだけ
 */
export function availablePages(data: SeasonData): CategoryPage[] {
  return [...availableSections(data).map((s) => SECTION_PAGES[s]), "results"];
}

/**
 * セクションタブの最後に置く、画面 4（比較ページ）への入口（spec「画面 1：セクションのページ」。AC176）。
 * このシーズン・カテゴリのページではないので、置く条件も今のページの印（aria-current）も無い
 */
export const COMPARE_TAB = { label: "データを比較", shortLabel: "比較", href: "/compare" } as const;

/** セクションタブのリンク（文字・URL・今のページか） */
export function sectionTabs(data: SeasonData, current: CategoryPage): { page: CategoryPage; label: string; shortLabel: string; href: string; current: boolean }[] {
  return availablePages(data).map((page) => ({
    page,
    label: PAGE_TAB_LABELS[page],
    shortLabel: PAGE_TAB_SHORT_LABELS[page],
    href: pagePath(page, data.season, data.category),
    current: page === current,
  }));
}
