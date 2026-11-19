import type { ProgressMode } from "./chart";
import { SEASON } from "./config";
import { STANDINGS_TABLES, type StandingsTableKind } from "./standings";

/** 画面 1 の、URL のクエリに保つ状態（spec 4 章 画面 1「状態の URL 保持」） */
export type ViewState = {
  mode: ProgressMode;
  selected: ReadonlySet<string>;
  pinned: string | null;
  /** 画面 2 の順位表の種類 */
  table: StandingsTableKind;
};

/** クエリ → 状態。知らない値・そのカテゴリに無い clubId は無視する */
export function parseViewState(search: string, clubIds: readonly string[]): ViewState {
  const params = new URLSearchParams(search);
  const known = new Set(clubIds);
  const view = params.get("view");
  const mode: ProgressMode = view === "rank" || view === "gap" ? view : "points";
  const clubs = params.get("clubs");
  const selected =
    clubs === null ? new Set(clubIds) : new Set(clubs.split(",").filter((id) => known.has(id)));
  const focus = params.get("focus");
  const pinned = focus !== null && selected.has(focus) ? focus : null;
  const tableParam = params.get("table");
  const table = STANDINGS_TABLES.find((t) => t === tableParam) ?? "all";
  return { mode, selected, pinned, table };
}

/** 画面 1 のセクション（spec 4 章「画面 1：セクションタブ」）。先頭が省略時の値 */
export const SECTIONS = ["chart", "standings", "results", "scatter"] as const;
export type Section = (typeof SECTIONS)[number];

/** 以前の「次節」のタブ（`section=next`）。今は「節ごとの試合」（results）にまとめた */
export const LEGACY_NEXT_SECTION = "next";

/** クエリの section の値 → セクション（`next` は `results` として読む）。知らない値は undefined */
function sectionOf(value: string | null): Section | undefined {
  if (value === LEGACY_NEXT_SECTION) return "results";
  return SECTIONS.find((s) => s === value);
}

/** クエリ `section` → セクション。知らない値・出せないセクションは chart */
export function parseSection(search: string, available: ReadonlySet<Section>): Section {
  const section = sectionOf(new URLSearchParams(search).get("section"));
  return section !== undefined && available.has(section) ? section : "chart";
}

/**
 * 状態 → クエリ（先頭の "?" つき。すべて省略時の値なら空文字）。
 * clubId は英小文字・数字・ハイフンだけなので、カンマを含めてそのまま書く
 */
export function serializeViewState(
  state: ViewState,
  clubIds: readonly string[],
  section: Section = "chart",
): string {
  const parts: string[] = [];
  if (state.mode !== "points") parts.push(`view=${state.mode}`);
  if (clubIds.some((id) => !state.selected.has(id))) {
    parts.push(`clubs=${clubIds.filter((id) => state.selected.has(id)).join(",")}`);
  }
  if (state.pinned !== null && state.selected.has(state.pinned)) parts.push(`focus=${state.pinned}`);
  if (state.table !== "all") parts.push(`table=${state.table}`);
  if (section !== "chart") parts.push(`section=${section}`);
  return parts.length > 0 ? `?${parts.join("&")}` : "";
}

/** 「一覧へ戻る」用に、シーズン・カテゴリごとの最後のクエリを覚えておく sessionStorage のキー */
export const lastQueryKey = (category: string, season: string = SEASON) => `jrank:last-query:${season}:${category}`;

/** 覚えておいたクエリとして使ってよい形か（自分で書いた値だけを通す） */
export const isStoredQuery = (value: string) => /^(\?[a-z0-9=,&-]*)?$/.test(value);

/**
 * カテゴリタブで引き継ぐクエリ（spec 4 章 画面 1「カテゴリタブを押す」）。
 * section・view・table だけを、知っている値で省略時と違うときに限って残す。clubs・focus は引き継がない
 */
export function carriedQuery(search: string): string {
  const params = new URLSearchParams(search);
  const parts: string[] = [];
  const view = params.get("view");
  if (view === "rank" || view === "gap") parts.push(`view=${view}`);
  const table = STANDINGS_TABLES.find((t) => t === params.get("table"));
  if (table !== undefined && table !== "all") parts.push(`table=${table}`);
  const section = sectionOf(params.get("section"));
  if (section !== undefined && section !== "chart") parts.push(`section=${section}`);
  return parts.length > 0 ? `?${parts.join("&")}` : "";
}
