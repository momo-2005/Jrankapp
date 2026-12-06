// 画面 1 の「過去と比較」（spec 4 章 画面 1。AC148）。過去シーズンのデータを読むのでサーバー側で使う
import { PAST_VIEW_LINES, RANK_LINES, SEASON } from "./config";
import { getPastSeasonsOf } from "./data";
import { computeRankLine, referenceSeasons } from "./rankLines";
import { seasonLabel } from "./seasons";
import { computeProgress } from "./standings";
import type { SeasonData } from "./types";
import type { PastViewOption } from "./viewState";

/** グラフに重ねる 1 本のライン（ブラウザに送るのは値だけ） */
export type PastLine = {
  /** グラフの dataKey（clubId と重ならない `l_` で始まる） */
  key: string;
  rank: number;
  /** ツールチップの名前（例「自動昇格ライン」） */
  label: string;
  /** 右端ラベル（ライン名から「ライン」を除いたもの。例「自動昇格」） */
  short: string;
  /** values[N - 1] が第 N 節の値。値の無い節は null */
  values: (number | null)[];
};

export type PastView = {
  lines: PastLine[];
  /** 参考にしたシーズンの表記（新しい順。例 ["2025", "2024"]） */
  seasons: string[];
  leaderId: string;
};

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
  const lines = PAST_VIEW_LINES[data.category].flatMap((rank): PastLine[] => {
    const line = computeRankLine({ category: data.category, rank }, references);
    const label = RANK_LINES[data.category].find((l) => l.rank === rank)?.label;
    if (!line || !label) return [];
    // 説明文に出すのは、どれか 1 本でも参考にしたシーズン（ラインのクラブがいたシーズン）
    for (const s of references) if (s.clubs.length >= rank) used.add(s.season);
    return [{ key: line.key, rank, label, short: label.replace(/ライン$/, ""), values: line.values }];
  });
  if (lines.length === 0) return null;
  const seasons = references.filter((s) => used.has(s.season)).map((s) => seasonLabel(s.season));
  return { lines, seasons, leaderId };
}

/** parseViewState・serializeViewState に渡す形 */
export const pastViewOption = (view: PastView | null): PastViewOption => (view ? { leaderId: view.leaderId } : null);
