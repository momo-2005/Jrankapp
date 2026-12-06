// 画面 1 の「過去と比較」の項目（URL の items。spec 4 章 画面 1。AC149）。ブラウザでも使う
import { itemKey, parseItems, type CompareItem } from "./compare";

/** URL の items → 項目。items が無いときは初めの項目（今季のこのカテゴリの首位）だけ。空文字は項目なし */
export function parsePastItems(
  search: string,
  initial: CompareItem,
  exists: (item: CompareItem) => boolean,
): CompareItem[] {
  const value = new URLSearchParams(search).get("items");
  return value === null ? [initial] : parseItems(value, exists);
}

/** 項目 → 「過去と比較」の URL のクエリ。初めの項目だけなら items を省略する */
export function pastViewQuery(items: readonly CompareItem[], initial: CompareItem): string {
  const isInitial = items.length === 1 && itemKey(items[0]) === itemKey(initial);
  return isInitial ? "?view=past" : `?view=past&items=${items.map(itemKey).join(",")}`;
}
