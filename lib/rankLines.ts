// 比較ページの順位ライン（spec 4 章 画面 4）。React に依存しない
import { CATEGORY_LABELS, RANK_LINES } from "./config";
import { computeProgress } from "./standings";
import { CATEGORIES, type Category, type SeasonData } from "./types";

export const MAX_RANK_LINES = 3;

/** URL の `lines` の 1 要素：`{category}:{順位}` */
export type RankLineRef = { category: Category; rank: number };

export const lineRefKey = (ref: RankLineRef) => `${ref.category}:${ref.rank}`;

export type RankLine = RankLineRef & {
  /** グラフの dataKey。項目の `s0`〜`s5` と重ならないよう `l_` で始める */
  key: string;
  /** 「{カテゴリ} {ライン名}」（例「J2 自動昇格ライン」） */
  name: string;
  /** values[N - 1] が第 N 節の値（参考シーズンの平均）。どの参考シーズンにも第 N 節が無ければ null */
  values: (number | null)[];
};

/** 候補の全ライン（表の順）。ドロップダウンの「{カテゴリ} {ライン名}（{順位}位）」に使う */
export const RANK_LINE_OPTIONS: (RankLineRef & { name: string })[] = CATEGORIES.flatMap((category) =>
  RANK_LINES[category].map(({ label, rank }) => ({ category, rank, name: `${CATEGORY_LABELS[category]} ${label}` })),
);

const LINE_PATTERN = /^([a-z0-9]+):(\d+)$/;

/** `lines` を読む。表に無いライン・重複・usable でないラインは無視し、残りの 4 本めより後も無視する */
export function parseLines(value: string | null, usable: (ref: RankLineRef) => boolean = () => true): RankLineRef[] {
  const refs: RankLineRef[] = [];
  for (const part of (value ?? "").split(",")) {
    const m = LINE_PATTERN.exec(part);
    const option = m && RANK_LINE_OPTIONS.find((o) => o.category === m[1] && o.rank === Number(m[2]));
    if (!option || refs.some((r) => lineRefKey(r) === lineRefKey(option))) continue;
    const ref: RankLineRef = { category: option.category, rank: option.rank };
    if (!usable(ref)) continue;
    refs.push(ref);
    if (refs.length === MAX_RANK_LINES) break;
  }
  return refs;
}

/** 参考にするシーズン：同じカテゴリで、クラブ数が現行シーズンのそのカテゴリと同じ過去シーズン */
export function referenceSeasons(current: SeasonData, past: readonly SeasonData[]): SeasonData[] {
  return past.filter((s) => s.category === current.category && s.clubs.length === current.clubs.length);
}

/**
 * 第 N 節の値 = 参考シーズンそれぞれで「消化済みの最大節の終了時点で R 位だったクラブ」の
 * 第 N 節終了時点の勝ち点の平均（第 N 節の無いシーズンは平均から外す）。参考シーズンが無ければ null
 */
export function computeRankLine(ref: RankLineRef, references: readonly SeasonData[]): RankLine | null {
  const option = RANK_LINE_OPTIONS.find((o) => o.category === ref.category && o.rank === ref.rank);
  if (!option || references.length === 0) return null;
  const progresses = references.map((s) => computeProgress(s));
  const rounds = Math.max(0, ...progresses.map((p) => p.length));

  // 各参考シーズンの、最終 R 位のクラブの節ごとの勝ち点
  const series = progresses.map((progress) => {
    const clubId = progress.at(-1)?.find((r) => r.rank === ref.rank)?.clubId;
    return progress.map((rows) => rows.find((r) => r.clubId === clubId)?.points);
  });
  const values = Array.from({ length: rounds }, (_, i) => {
    const points = series.map((s) => s[i]).filter((v): v is number => v !== undefined);
    return points.length > 0 ? points.reduce((a, b) => a + b, 0) / points.length : null;
  });
  return { ...ref, key: `l_${ref.category}_${ref.rank}`, name: option.name, values };
}

/** ツールチップ・要約表の値（小数 1 桁） */
export function formatLineValue(value: number): string {
  return value.toFixed(1);
}
