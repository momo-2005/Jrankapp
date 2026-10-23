"use client";

import { CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { layoutEndLabels, pointTicks, rankTicks, roundAxisEnd, roundTicks, type ChartMode } from "@/lib/chart";
import { clubColorVars } from "@/lib/color";
import { compareRows, seriesLabel, seriesName, standingAt, type CompareSeries } from "@/lib/compare";

type Props = {
  series: CompareSeries[];
  mode: ChartMode;
  /** 縦の補助線を引く節（要約表の比較節） */
  markerRound?: number;
  height?: number;
};

// 余白・ラベルの間隔は画面 1 の ProgressChart と同じ。右端ラベルが長い（「水戸 2025」）ので右だけ広げる
const MARGIN = { top: 8, right: 88, bottom: 8, left: 0 };
const X_AXIS_HEIGHT = 30;
const LABEL_GAP = 12;

/** 比較ページの折れ線グラフ（spec 4 章 画面 4）。1 項目＝1 本の線 */
export function CompareChart({ series, mode, markerRound, height = 380 }: Props) {
  const axisEnd = roundAxisEnd(Math.max(0, ...series.map((s) => s.progress.length)));
  const rows = compareRows(series, mode, axisEnd);
  const label = mode === "points" ? "勝ち点推移" : "順位推移";

  const maxPoints = Math.max(0, ...series.map((s) => standingAt(s, s.progress.length)?.points ?? 0));
  const clubCount = Math.max(1, ...series.map((s) => s.clubCount));
  const yTicks = mode === "points" ? pointTicks(maxPoints) : rankTicks(clubCount);
  const yDomain: [number, number] = mode === "points" ? [0, yTicks.at(-1)!] : [1, clubCount];

  // 右端ラベルの重なり回避は、同じ節で終わるラベルどうしで行う（spec 4 章 画面 4）
  const plotHeight = height - MARGIN.top - MARGIN.bottom - X_AXIS_HEIGHT;
  const toPixel = (value: number) => {
    const [min, max] = yDomain;
    const ratio = max === min ? 0 : (value - min) / (max - min);
    return MARGIN.top + (mode === "points" ? 1 - ratio : ratio) * plotHeight;
  };
  const labelOffsets = new Map<string, number>();
  for (const end of new Set(series.map((s) => s.progress.length))) {
    const group = series.filter((s) => s.progress.length === end && end > 0);
    const offsets = layoutEndLabels(
      group.map((s) => ({ id: s.id, y: toPixel(rows[end - 1]?.[s.id] ?? 0) })),
      LABEL_GAP,
      MARGIN.top + plotHeight,
    );
    for (const [id, offset] of offsets) labelOffsets.set(id, offset);
  }

  return (
    <figure className="chart" aria-label={label}>
      <ResponsiveContainer width="100%" height={height} initialDimension={{ width: 720, height }}>
        <LineChart data={rows} margin={MARGIN}>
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
            stroke="var(--axis)"
            tick={{ fill: "var(--ink-muted)", fontSize: 12 }}
            width={40}
            allowDecimals={false}
            reversed={mode === "rank"}
            domain={yDomain}
            ticks={yTicks}
          />
          {markerRound !== undefined ? (
            <ReferenceLine
              className="round-marker"
              x={markerRound}
              stroke="var(--accent)"
              strokeDasharray="4 3"
              ifOverflow="hidden"
            />
          ) : null}
          <Tooltip
            content={({ active, label: round }) =>
              active && typeof round === "number" ? <CompareTooltip series={series} round={round} /> : null
            }
            cursor={{ stroke: "var(--axis)", strokeWidth: 1 }}
          />
          {series.map((s) => (
            <Line
              key={s.id}
              className={`club-line compare-line compare-line-${s.id}`}
              dataKey={s.id}
              name={seriesLabel(s)}
              type="linear"
              stroke={s.club.color}
              strokeWidth={2}
              strokeDasharray={s.dash || undefined}
              dot={false}
              activeDot={{ r: 4 }}
              connectNulls={false}
              isAnimationActive={false}
              style={clubColorVars(s.club.color)}
              label={(props) => {
                if (props.index !== s.progress.length - 1) return null;
                const point = props.viewBox as { x?: number; y?: number } | undefined;
                const x = Number(point?.x ?? props.x ?? 0);
                const y = Number(point?.y ?? props.y ?? 0) + (labelOffsets.get(s.id) ?? 0);
                return (
                  <text
                    className={`end-label end-label-${s.id}`}
                    data-offset={labelOffsets.get(s.id) ?? 0}
                    x={x + 6}
                    y={y}
                    dominantBaseline="middle"
                    fill={s.club.color}
                    fontSize={11}
                    fontWeight={700}
                    style={clubColorVars(s.club.color)}
                  >
                    {seriesLabel(s)}
                  </text>
                );
              }}
            />
          ))}
        </LineChart>
      </ResponsiveContainer>
    </figure>
  );
}

/** その節まで消化している各項目の順位・勝ち点（項目の並び順） */
function CompareTooltip({ series, round }: { series: CompareSeries[]; round: number }) {
  const shown = series.flatMap((s) => {
    const standing = standingAt(s, round);
    return standing ? [{ s, standing }] : [];
  });
  if (shown.length === 0) return null;
  return (
    <div className="chart-tooltip">
      <p className="chart-tooltip-title">第{round}節</p>
      <ol className="chart-tooltip-list">
        {shown.map(({ s, standing }) => (
          <li key={s.id}>
            <LineSample color={s.club.color} dash={s.dash} />
            <span className="chart-tooltip-name">{seriesName(s)}</span>
            <span className="num">{standing.rank}位</span>
            <span className="num">{standing.points}点</span>
          </li>
        ))}
      </ol>
    </div>
  );
}

/** 線見本：グラフの線と同じ色・線の種類の短い線（色だけで見分けさせないため） */
export function LineSample({ color, dash }: { color: string; dash: string }) {
  return (
    <svg className="line-sample" width="28" height="10" viewBox="0 0 28 10" aria-hidden style={clubColorVars(color)}>
      <line x1="1" y1="5" x2="27" y2="5" stroke={color} strokeWidth="2.5" strokeDasharray={dash || undefined} />
    </svg>
  );
}
