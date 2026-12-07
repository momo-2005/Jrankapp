// 画面 1 の「過去と比較」（spec 4 章 画面 1。AC148）。過去シーズンのデータを読むのでサーバー側で使う
import { PAST_VIEW_LINES, RANK_LINES, SEASON } from "./config";
import { getPastSeasonsOf } from "./data";
import { computeRankLine, referenceSeasons, type RankLine } from "./rankLines";
import { seasonLabel } from "./seasons";
import { computeProgress } from "./standings";
import type { Category, SeasonData } from "./types";

export type PastView = {
  /**
   * 重ねるライン（ブラウザに送るのは値だけ）。name はツールチップの「自動昇格ライン」、
   * endLabel は右端ラベルの「自動昇格」（ライン名から「ライン」を除いたもの）
   */
  lines: RankLine[];
  /** 参考にしたシーズンの表記（新しい順。例 ["2025", "2024"]） */
  seasons: string[];
  /** 初めの項目にする今季の首位 */
  leaderId: string;
};

/**
 * 「過去と比較」でのラインの名前（AC156）。このページのカテゴリの平均のラインは「自動昇格ライン」
 * （右端ラベルは「自動昇格」）、ほかのカテゴリ・年ごとのラインは比較ページと同じ名前のまま
 */
export function pastLineOf(line: RankLine, category: Category): RankLine {
  if (line.category !== category || line.season) return line;
  const label = RANK_LINES[category].find((l) => l.rank === line.rank)?.label;
  return label ? { ...line, name: label, endLabel: label.replace(/ライン$/, "") } : line;
}

/**
 * 「過去と比較」の中身。現行シーズンでないとき・試合結果が無いとき・出せるラインが 1 本も無いときは null
 * （このときはタブを出さない）
 */
export function pastViewOf(data: SeasonData): PastView | null {
  if (data.season !== SEASON) return null;
  const leaderId = computeProgress(data).at(-1)?.find((r) => r.rank === 1)?.clubId;
  if (leaderId === undefined) return null;
  const references = referenceSeasons(data, getPastSeasonsOf(data.category));
  const used = new Set<string>();
  const lines = PAST_VIEW_LINES[data.category].flatMap((rank): RankLine[] => {
    const line = computeRankLine({ category: data.category, rank }, references);
    if (!line) return [];
    // 説明文に出すのは、どれか 1 本でも参考にしたシーズン（ラインのクラブがいたシーズン）
    for (const s of references) if (s.clubs.length >= rank) used.add(s.season);
    return [pastLineOf(line, data.category)];
  });
  if (lines.length === 0) return null;
  const seasons = references.filter((s) => used.has(s.season)).map((s) => seasonLabel(s.season));
  return { lines, seasons, leaderId };
}
