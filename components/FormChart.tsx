"use client";

import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { roundAxisEnd, roundTicks } from "@/lib/chart";
import type { RoundMatches } from "@/lib/clubDetail";
import { clubColorVars, lightModeColor } from "@/lib/color";
import { formTooltip, type FormPoint } from "@/lib/form";
import { IGNORE_TOUCH } from "@/lib/touch";
import type { Club } from "@/lib/types";
import { ClubRoundTooltip, resultDot } from "./ClubRoundMarks";

type Props = {
  series: readonly FormPoint[];
  club: Club;
  height?: number;
  /** そのクラブの節ごとの終わった試合。渡すと試合の無い節は点を打たず、結果の色の点を打つ（spec 4 章 画面 3。AC151） */
  clubMatches?: RoundMatches;
};

/** 調子の推移グラフ（spec 4 章 画面 3）。縦軸 0〜3、線はクラブカラー（ダークは --club-dark） */
export function FormChart({ series, club, height = 200, clubMatches }: Props) {
  const axisEnd = roundAxisEnd(series.length);
  const points: FormPoint[] = clubMatches
    ? series.map((p) => (clubMatches.has(p.round) ? p : { ...p, value: null }))
    : [...series];
  return (
    <figure className="chart form-chart" aria-label="調子の推移" {...IGNORE_TOUCH}>
      <ResponsiveContainer width="100%" height={height} initialDimension={{ width: 360, height }}>
        <LineChart data={points} margin={{ top: 8, right: 16, bottom: 8, left: 0 }}>
          <CartesianGrid stroke="var(--grid)" vertical={false} />
          <XAxis
            dataKey="round"
            type="number"
            domain={[1, axisEnd]}
            ticks={roundTicks(axisEnd)}
            allowDecimals={false}
            stroke="var(--axis)"
            tick={{ fill: "var(--ink-muted)", fontSize: 12 }}
            label={{ value: "節", position: "insideBottomRight", offset: -4, fill: "var(--ink-muted)", fontSize: 12 }}
          />
          <YAxis
            domain={[0, 3]}
            ticks={[0, 1, 2, 3]}
            width={40}
            stroke="var(--axis)"
            tick={{ fill: "var(--ink-muted)", fontSize: 12 }}
          />
          <Tooltip
            content={({ active, payload }) => {
              const p = payload?.[0]?.payload as FormPoint | undefined;
              if (!active || !p || p.value === null) return null;
              if (clubMatches) return <ClubRoundTooltip matches={clubMatches} round={p.round} footer={formTooltip(p)} />;
              return <div className="chart-tooltip form-tooltip">{formTooltip(p)}</div>;
            }}
          />
          <Line
            className="club-line form-line"
            dataKey="value"
            name="直近5試合の1試合平均勝ち点"
            stroke={lightModeColor(club.color)}
            style={clubColorVars(club.color)}
            strokeWidth={2}
            dot={clubMatches ? resultDot(clubMatches, "form-dot") : false}
            connectNulls={false}
            isAnimationActive={false}
          />
        </LineChart>
      </ResponsiveContainer>
    </figure>
  );
}
