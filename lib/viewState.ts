import type { ProgressMode } from "./chart";
import { SEASON } from "./config";
import type { CategoryPage } from "./seasons";
import { STANDINGS_TABLES, type StandingsTableKind } from "./standings";

/** 画面 1 のグラフ切り替えタブ。グラフの種類に「過去と比較」（AC148）を足したもの */
export type GraphView = ProgressMode | "past";

/** 「過去と比較」は勝ち点の線に昇格・優勝ラインを重ねたもの。OG 画像などでは勝ち点推移として扱う */
export const chartModeOf = (view: GraphView): ProgressMode => (view === "past" ? "points" : view);

/** 画面 1 の、URL のクエリに保つ状態（spec 4 章 画面 1「状態の URL 保持」） */
export type ViewState = {
  mode: GraphView;
  selected: ReadonlySet<string>;
  pinned: string | null;
  /** 画面 2 の順位表の種類 */
  table: StandingsTableKind;
};

/**
 * クエリ → 状態。知らない値・そのカテゴリに無い clubId は無視する。
 * pastAllowed は「過去と比較」を使えるページか（現行シーズンで、出せるラインがあるとき。AC148）。
 * initialSelected は clubs が無いときの選択（省略時は全クラブ。760px 未満の推移グラフでは初めの 6 クラブ。AC166）
 */
export function parseViewState(
  search: string,
  clubIds: readonly string[],
  pastAllowed = false,
  initialSelected: readonly string[] = clubIds,
): ViewState {
  const params = new URLSearchParams(search);
  const known = new Set(clubIds);
  const view = params.get("view");
  // 「過去と比較」を使えないページでは、view=past は勝ち点推移として扱う
  const mode: GraphView = view === "rank" || view === "gap" || (view === "past" && pastAllowed) ? view : "points";
  const clubs = params.get("clubs");
  const selected =
    clubs === null ? new Set(initialSelected) : new Set(clubs.split(",").filter((id) => known.has(id)));
  const focus = params.get("focus");
  const pinned = focus !== null && selected.has(focus) ? focus : null;
  const tableParam = params.get("table");
  const table = STANDINGS_TABLES.find((t) => t === tableParam) ?? "all";
  return { mode, selected, pinned, table };
}

/** 画面 1 のセクション（spec 4 章「画面 1：セクションのページ」）。それぞれ別のページ（lib/sections の SECTION_PAGES） */
export const SECTIONS = ["chart", "standings", "results", "scatter"] as const;
export type Section = (typeof SECTIONS)[number];

/**
 * 状態 → クエリ（先頭の "?" つき。すべて省略時の値なら空文字）。
 * clubId は英小文字・数字・ハイフンだけなので、カンマを含めてそのまま書く。
 * 選択が初めの選択（initialSelected。省略時は全クラブ）と同じときは clubs を省く。
 * 初めの選択が全クラブでないとき（760px 未満）に全クラブを選ぶと、clubs に全クラブを並べて書く（AC166）
 */
export function serializeViewState(
  state: ViewState,
  clubIds: readonly string[],
  initialSelected: readonly string[] = clubIds,
): string {
  // 「過去と比較」は clubs・focus を使わない（項目は items。lib/pastItems）。切り替えると項目は初めに戻る（AC149）
  if (state.mode === "past") return "?view=past";
  const parts: string[] = [];
  if (state.mode !== "points") parts.push(`view=${state.mode}`);
  const initial = new Set(initialSelected);
  const sameAsInitial = clubIds.every((id) => state.selected.has(id) === initial.has(id));
  if (!sameAsInitial) {
    parts.push(`clubs=${clubIds.filter((id) => state.selected.has(id)).join(",")}`);
  }
  if (state.pinned !== null && state.selected.has(state.pinned)) parts.push(`focus=${state.pinned}`);
  if (state.table !== "all") parts.push(`table=${state.table}`);
  return parts.length > 0 ? `?${parts.join("&")}` : "";
}

/** 「一覧へ戻る」用に、シーズン・カテゴリごとの最後のクエリを覚えておく sessionStorage のキー */
export const lastQueryKey = (category: string, season: string = SEASON) => `jrank:last-query:${season}:${category}`;

/** 覚えておいたクエリとして使ってよい形か（自分で書いた値だけを通す） */
export const isStoredQuery = (value: string) => /^(\?[a-z0-9=,&-]*)?$/.test(value);

/**
 * カテゴリタブで引き継ぐクエリ（spec 4 章 画面 1「カテゴリタブを押す」。AC138）。
 * 推移グラフのページは view、順位表のページは table だけを、知っている値で省略時と違うときに限って残す。
 * clubs・focus は引き継がない。ほかのページは何も引き継がない
 */
export function carriedQuery(search: string, page: CategoryPage): string {
  const params = new URLSearchParams(search);
  if (page === "category") {
    const view = params.get("view");
    // 「過去と比較」も引き継ぐ（移った先で使えなければ勝ち点推移として出る）
    return view === "rank" || view === "gap" || view === "past" ? `?view=${view}` : "";
  }
  if (page === "standings") {
    const table = STANDINGS_TABLES.find((t) => t === params.get("table"));
    return table !== undefined && table !== "all" ? `?table=${table}` : "";
  }
  return "";
}
