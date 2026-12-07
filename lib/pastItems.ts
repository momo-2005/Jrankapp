// 画面 1 の「過去と比較」の項目とライン（URL の items・lines。spec 4 章 画面 1。AC149・AC150）。ブラウザでも使う
import { itemKey, parseItems, type CompareItem } from "./compare";
import { lineRefKey, parseLines, type RankLine } from "./rankLines";

/** URL の items → 項目。items が無いときは初めの項目（今季のこのカテゴリの首位）だけ。空文字は項目なし */
export function parsePastItems(
  search: string,
  initial: CompareItem,
  exists: (item: CompareItem) => boolean,
): CompareItem[] {
  const value = new URLSearchParams(search).get("items");
  return value === null ? [initial] : parseItems(value, exists);
}

/**
 * URL の lines → 表示中のライン（available の順）。lines が無いときは available すべて。空文字はラインなし。
 * available に無いライン（ほかのカテゴリ・年ごと・PAST_VIEW_LINES に無い順位）は無視する
 */
export function parsePastLines(search: string, available: readonly RankLine[]): RankLine[] {
  const value = new URLSearchParams(search).get("lines");
  if (value === null) return [...available];
  const keys = new Set(available.map(lineRefKey));
  const shown = new Set(parseLines(value, (ref) => keys.has(lineRefKey(ref))).map(lineRefKey));
  return available.filter((line) => shown.has(lineRefKey(line)));
}

/**
 * 項目・表示中のライン → 「過去と比較」の URL のクエリ。
 * 初めの項目だけなら items を、ラインがすべて出ているなら lines を省略する
 */
export function pastViewQuery(
  items: readonly CompareItem[],
  initial: CompareItem,
  lines: readonly RankLine[] = [],
  available: readonly RankLine[] = lines,
): string {
  const parts = ["view=past"];
  const isInitial = items.length === 1 && itemKey(items[0]) === itemKey(initial);
  if (!isInitial) parts.push(`items=${items.map(itemKey).join(",")}`);
  if (lines.length !== available.length) parts.push(`lines=${lines.map(lineRefKey).join(",")}`);
  return `?${parts.join("&")}`;
}
