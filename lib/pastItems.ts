// 画面 1 の「過去と比較」の項目とライン（URL の items・lines。spec 4 章 画面 1。AC149・AC150）。ブラウザでも使う
import { itemKey, parseItems, type CompareItem } from "./compare";
import { lineRefKey, parseLines, type RankLine, type RankLineRef } from "./rankLines";

/** URL の items → 項目。items が無いときは初めの項目（今季のこのカテゴリの首位）だけ。空文字は項目なし */
export function parsePastItems(
  search: string,
  initial: CompareItem,
  exists: (item: CompareItem) => boolean,
): CompareItem[] {
  const value = new URLSearchParams(search).get("items");
  return value === null ? [initial] : parseItems(value, exists);
}

/** ライン → URL の lines の 1 要素（名前・値を除く） */
export const toLineRef = (line: RankLineRef): RankLineRef => ({
  category: line.category,
  rank: line.rank,
  ...(line.season ? { season: line.season } : {}),
});

/**
 * URL の lines → 表示中のライン（lines の並び順）。lines が無いときは初めのライン（defaults）すべて。
 * 空文字はラインなし。値の分かっているライン（defaults と、サーバーが lines から集計した fromQuery）に
 * 無いもの（表に無い・参考シーズンが無いなど）は無視し、4 本めより後も無視する（AC150・AC156）
 */
export function parsePastLines(
  search: string,
  defaults: readonly RankLine[],
  fromQuery: readonly RankLine[] = [],
): RankLine[] {
  const value = new URLSearchParams(search).get("lines");
  if (value === null) return [...defaults];
  // 名前は defaults のもの（このページのカテゴリの平均のライン）を優先する
  const known = new Map<string, RankLine>();
  for (const line of [...defaults, ...fromQuery]) if (!known.has(lineRefKey(line))) known.set(lineRefKey(line), line);
  return parseLines(value, (ref) => known.has(lineRefKey(ref))).map((ref) => known.get(lineRefKey(ref))!);
}

/**
 * 項目・表示中のライン → 「過去と比較」の URL のクエリ。
 * 初めの項目だけなら items を、初めのライン（defaults）と同じ並びなら lines を省略する
 */
export function pastViewQuery(
  items: readonly CompareItem[],
  initial: CompareItem,
  lines: readonly RankLineRef[] = [],
  defaults: readonly RankLineRef[] = lines,
): string {
  const parts = ["view=past"];
  const isInitial = items.length === 1 && itemKey(items[0]) === itemKey(initial);
  if (!isInitial) parts.push(`items=${items.map(itemKey).join(",")}`);
  const lineKeys = lines.map(lineRefKey).join(",");
  if (lineKeys !== defaults.map(lineRefKey).join(",")) parts.push(`lines=${lineKeys}`);
  return `?${parts.join("&")}`;
}
