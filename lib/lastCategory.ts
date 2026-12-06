// 最後に開いた画面 1 を覚えて、画面 4 のサイドバーのリンク先に使う（spec 4 章「画面 1：セクションタブ」・画面 4）
import { SEASON } from "./config";
import { SECTION_PAGES } from "./sections";
import { categoriesOf, pagePath, SEASONS } from "./seasons";
import type { Category } from "./types";
import { isStoredQuery, LEGACY_NEXT_SECTION, lastQueryKey, SECTIONS, type Section } from "./viewState";

export const LAST_CATEGORY_KEY = "jrank:last-category";

export type LastCategory = { season: string; category: Category; sections: Section[] };

/** 覚えていないときの土台：現行シーズンの J1、セクションは 5 つすべて */
export const DEFAULT_LAST_CATEGORY: LastCategory = { season: SEASON, category: "j1", sections: [...SECTIONS] };

/** 覚えておいた JSON を読む。形が違う・知らないシーズンやカテゴリなら null */
export function parseLastCategory(raw: string | null): LastCategory | null {
  if (raw === null) return null;
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    return null;
  }
  if (typeof value !== "object" || value === null) return null;
  const { season, category, sections } = value as Record<string, unknown>;
  if (typeof season !== "string" || !SEASONS.includes(season)) return null;
  const category_ = categoriesOf(season).find((c) => c === category);
  if (category_ === undefined) return null;
  if (!Array.isArray(sections)) return null;
  // 並びは SECTIONS の順にそろえ、知らない値は捨てる。chart はいつも出せる。
  // 以前の「次節」（next）は「節ごとの試合」（results）にまとめたので、results として読む
  const known = SECTIONS.filter(
    (s) => s === "chart" || sections.includes(s) || (s === "results" && sections.includes(LEGACY_NEXT_SECTION)),
  );
  return { season, category: category_, sections: known };
}

export function writeLastCategory(last: LastCategory): void {
  try {
    window.sessionStorage.setItem(LAST_CATEGORY_KEY, JSON.stringify(last));
  } catch {
    // 保存できなくても、画面 4 のリンク先が現行シーズンの J1 になるだけ
  }
}

/** sessionStorage から、最後の画面 1 と、そのときのクエリを読む */
export function readLastCategory(): { last: LastCategory; query: string } {
  try {
    const last = parseLastCategory(window.sessionStorage.getItem(LAST_CATEGORY_KEY)) ?? DEFAULT_LAST_CATEGORY;
    const stored = window.sessionStorage.getItem(lastQueryKey(last.category, last.season)) ?? "";
    return { last, query: isStoredQuery(stored) ? stored : "" };
  } catch {
    return { last: DEFAULT_LAST_CATEGORY, query: "" };
  }
}

/** そのセクションのページで使うクエリ（推移グラフは view・clubs・focus、順位表は table。ほかは無し） */
const PAGE_QUERY_KEYS: Record<Section, readonly string[]> = {
  chart: ["view", "clubs", "focus"],
  standings: ["table"],
  results: [],
  scatter: [],
};

/** セクションのページの URL。覚えておいたクエリのうち、そのページで使うものだけを元の順で残す */
export function sectionHref(last: LastCategory, query: string, section: Section): string {
  const keys = PAGE_QUERY_KEYS[section];
  // URLSearchParams はカンマを %2C にするので、自分で組み立てる（clubs=a,b の形を保つ）
  const parts = [...new URLSearchParams(query)].filter(([k]) => keys.includes(k)).map(([k, v]) => `${k}=${v}`);
  return `${pagePath(SECTION_PAGES[section], last.season, last.category)}${parts.length > 0 ? `?${parts.join("&")}` : ""}`;
}
