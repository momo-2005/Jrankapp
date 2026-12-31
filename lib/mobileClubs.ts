// 画面幅 760px 未満の推移グラフの初めの選択（spec「全画面共通：スマホの画面」のフェーズ 2。AC165）

/** スマホで初めに選ぶクラブの数（比較ページの上限と同じ） */
export const MOBILE_DEFAULT_CLUBS = 6;

/**
 * URL に clubs が無いときに、760px 未満で初めに選ぶクラブ。
 * お気に入りのうちこのカテゴリにいるクラブを登録順に最大 max 入れ、残りの枠を順位表の上から埋める。
 * 返す clubId は順位表の順（order の順）
 * @param order 消化済みの最大節の終了時点の全体の順位表の順の clubId（そのカテゴリの全クラブ）
 * @param favorites お気に入りの clubId（登録順。このカテゴリにいないクラブは無視する）
 */
export function mobileDefaultClubs(
  order: readonly string[],
  favorites: Iterable<string>,
  max: number = MOBILE_DEFAULT_CLUBS,
): string[] {
  const inCategory = new Set(order);
  const chosen = new Set([...favorites].filter((id) => inCategory.has(id)).slice(0, max));
  for (const id of order) {
    if (chosen.size >= max) break;
    chosen.add(id);
  }
  return order.filter((id) => chosen.has(id));
}
