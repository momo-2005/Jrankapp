import type { StandingRow } from "./types";

export type ChartMode = "points" | "rank";
/** 画面 1 のグラフの種類。比較ページ（ChartMode）に「首位との差」を足したもの */
export type ProgressMode = ChartMode | "gap";

/** 第 N 節の首位との差：その節の 1 位の勝ち点 − そのクラブの勝ち点（spec 4 章 画面 1） */
export function gapToLeader(rows: StandingRow[], standing: StandingRow): number {
  return (rows[0]?.points ?? standing.points) - standing.points;
}

/** 全節・全クラブの首位との差の最大（縦軸の目盛り用） */
export function maxGap(progress: StandingRow[][]): number {
  return Math.max(0, ...progress.flatMap((rows) => rows.map((r) => gapToLeader(rows, r))));
}

/** Recharts 用の行：{ round: 1, kashima: 3, urawa: 0, ... } */
export type ChartRow = { round: number } & Record<string, number>;

export function toChartRows(progress: StandingRow[][], mode: ProgressMode): ChartRow[] {
  return progress.map((rows, index) => {
    const row: ChartRow = { round: index + 1 };
    for (const standing of rows) {
      row[standing.clubId] =
        mode === "points" ? standing.points : mode === "gap" ? gapToLeader(rows, standing) : standing.rank;
    }
    return row;
  });
}

/** 横軸の右端。消化済みの最大節（1 節だけのときは 2）（spec 4 章 画面 1） */
export function roundAxisEnd(lastRound: number): number {
  return Math.max(lastRound, 2);
}

/** 横軸の目盛り：1・5 の倍数・右端の節 */
export function roundTicks(axisEnd: number): number[] {
  const ticks = [1];
  for (let round = 5; round < axisEnd; round += 5) ticks.push(round);
  if (axisEnd > 1) ticks.push(axisEnd);
  return ticks;
}

/** 順位軸の目盛り：1・5 の倍数・最下位 */
export function rankTicks(clubCount: number): number[] {
  const ticks = [1];
  for (let rank = 5; rank < clubCount; rank += 5) ticks.push(rank);
  if (clubCount > 1) ticks.push(clubCount);
  return ticks;
}

/** 勝ち点軸の目盛り：0 から 5 刻み（最大が 50 を超えたら 10 刻み）。上端は最大以上で最小の目盛り */
export function pointTicks(maxPoints: number): number[] {
  const step = maxPoints > 50 ? 10 : 5;
  const top = Math.max(step, Math.ceil(maxPoints / step) * step);
  const ticks: number[] = [];
  for (let value = 0; value <= top; value += step) ticks.push(value);
  return ticks;
}

/**
 * 右端ラベルの縦のずらし量（px）。y（画面座標、下ほど大きい）の近いラベルどうしが
 * minGap 未満にならないよう上から順に下へ押し出し、maxY を超えた分は下から詰め直す
 */
export function layoutEndLabels(
  items: { id: string; y: number }[],
  minGap: number,
  maxY = Infinity,
): Map<string, number> {
  const sorted = [...items].sort((a, b) => a.y - b.y || (a.id < b.id ? -1 : 1));
  const placed = sorted.map((item) => item.y);
  for (let i = 1; i < placed.length; i++) placed[i] = Math.max(placed[i], placed[i - 1] + minGap);
  let limit = maxY;
  for (let i = placed.length - 1; i >= 0; i--) {
    placed[i] = Math.min(placed[i], limit);
    limit = placed[i] - minGap;
  }
  return new Map(sorted.map((item, i) => [item.id, placed[i] - item.y]));
}

/** 760px 未満のグラフの中の文字の最小（spec「全画面共通：スマホの画面」の AC174。12px 未満の文字は使わない） */
export const NARROW_MIN_TEXT = 12;

/** グラフの中の文字の大きさ。760px 未満では 12px 未満を 12px にし、760px 以上はそのまま */
export const chartTextSize = (px: number, narrow: boolean) => (narrow ? Math.max(px, NARROW_MIN_TEXT) : px);
