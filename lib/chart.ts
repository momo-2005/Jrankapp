import type { StandingRow } from "./types";

export type ChartMode = "points" | "rank";

/** Recharts 用の行：{ round: 1, kashima: 3, urawa: 0, ... } */
export type ChartRow = { round: number } & Record<string, number>;

export function toChartRows(progress: StandingRow[][], mode: ChartMode): ChartRow[] {
  return progress.map((rows, index) => {
    const row: ChartRow = { round: index + 1 };
    for (const standing of rows) {
      row[standing.clubId] = mode === "points" ? standing.points : standing.rank;
    }
    return row;
  });
}
