// 勝ち点推移グラフの順位ライン（spec 4 章 画面 1）
import { computeProgress } from "./standings";
import type { SeasonData } from "./types";

export type RankLine = {
  /** グラフの dataKey。clubId（英小文字・数字・ハイフン）と重ならないよう "__" で始める */
  key: string;
  label: string;
  rank: number;
  /** values[N - 1] が第 N 節の値（参考シーズンの平均）。どの参考シーズンにも第 N 節が無ければ null */
  values: (number | null)[];
};

/** 参考にするシーズン：同じカテゴリで、クラブ数が現行シーズンと同じ過去シーズン */
export function referenceSeasons(current: SeasonData, past: readonly SeasonData[]): SeasonData[] {
  return past.filter((s) => s.category === current.category && s.clubs.length === current.clubs.length);
}

/**
 * 各ラインの第 N 節の値 = 参考シーズンそれぞれで「消化済みの最大節の終了時点で R 位だったクラブ」の
 * 第 N 節終了時点の勝ち点の平均（第 N 節の無いシーズンは平均から外す）。参考シーズンが無ければ空
 */
export function computeRankLines(
  lines: readonly { label: string; rank: number }[],
  references: readonly SeasonData[],
): RankLine[] {
  if (references.length === 0) return [];
  const progresses = references.map((s) => computeProgress(s));
  const rounds = Math.max(0, ...progresses.map((p) => p.length));

  return lines.map(({ label, rank }) => {
    // 各参考シーズンの、最終 R 位のクラブの節ごとの勝ち点
    const series = progresses.map((progress) => {
      const clubId = progress.at(-1)?.find((r) => r.rank === rank)?.clubId;
      return progress.map((rows) => rows.find((r) => r.clubId === clubId)?.points);
    });
    const values = Array.from({ length: rounds }, (_, i) => {
      const points = series.map((s) => s[i]).filter((v): v is number => v !== undefined);
      return points.length > 0 ? points.reduce((a, b) => a + b, 0) / points.length : null;
    });
    return { key: `__line_${rank}`, label, rank, values };
  });
}

/** ツールチップの値（小数 1 桁） */
export function formatLineValue(value: number): string {
  return value.toFixed(1);
}
