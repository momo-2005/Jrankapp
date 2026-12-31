"use client";

import { CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { chartTextSize, layoutEndLabels, pointTicks, rankTicks, roundAxisEnd, roundTicks, type ChartMode } from "@/lib/chart";
import { useIsNarrow } from "@/lib/media";
import { clubColorVars, lightModeColor } from "@/lib/color";
import { compareRows, seriesLabel, seriesName, standingAt, type CompareSeries } from "@/lib/compare";
import { formatLineValue, type RankLine } from "@/lib/rankLines";
import { IGNORE_TOUCH } from "@/lib/touch";

type Props = {
  series: CompareSeries[];
  /** 順位ライン（勝ち点推移のときだけ渡す）。第 1 節〜横軸の右端まで引く */
  rankLines?: RankLine[];
  mode: ChartMode;
  /** 縦の補助線を引く節（要約表の比較節） */
  markerRound?: number;
  /** 横軸をラインの値のある最後の節まで延ばす（画面 1 の「過去と比較」。AC148） */
  extendToLines?: boolean;
  height?: number;
};

// 余白・ラベルの間隔は画面 1 の ProgressChart と同じ。右端ラベルが長い（「水戸 2025」）ので右だけ広げる
const MARGIN = { top: 8, right: 88, bottom: 8, left: 0 };
const X_AXIS_HEIGHT = 30;
const LABEL_GAP = 12;

/** 比較ページの折れ線グラフ（spec 4 章 画面 4）。1 項目＝1 本の線 */
export function CompareChart({ series, rankLines = [], mode, markerRound, extendToLines = false, height = 380 }: Props) {
  // 右端のラベルの大きさ。760px 未満は 12px（AC174）
  const narrow = useIsNarrow();
  const axisEnd = Math.max(
    roundAxisEnd(Math.max(0, ...series.map((s) => s.progress.length))),
    ...(extendToLines ? rankLines.map((line) => line.values.findLastIndex((v) => v !== null) + 1) : []),
  );
  const rows = compareRows(series, mode, axisEnd);
  for (const line of rankLines) {
    rows.forEach((row, i) => {
      const value = line.values[i];
      if (value !== null && value !== undefined) row[line.key] = value;
    });
  }
  const label = mode === "points" ? "勝ち点推移" : "順位推移";

  // 順位ラインが上で切れないよう、横軸の範囲にあるラインの値も含める（spec 4 章 画面 4）
  const lineValues = rankLines.flatMap((line) => rows.map((row) => row[line.key]).filter((v) => v !== undefined));
  const maxPoints = Math.max(0, ...series.map((s) => standingAt(s, s.progress.length)?.points ?? 0), ...lineValues);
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
  // 順位ラインは値のある最後の行（ふつうは横軸の右端）で終わる
  const lineEnds = new Map(
    rankLines.map((line) => [line.key, rows.findLastIndex((row) => row[line.key] !== undefined) + 1] as const),
  );
  const ends = [
    ...series.map((s) => ({ id: s.id, end: s.progress.length })),
    ...rankLines.map((line) => ({ id: line.key, end: lineEnds.get(line.key) ?? 0 })),
  ];
  const labelOffsets = new Map<string, number>();
  for (const end of new Set(ends.map((e) => e.end))) {
    const group = ends.filter((e) => e.end === end && end > 0);
    const offsets = layoutEndLabels(
      group.map((e) => ({ id: e.id, y: toPixel(rows[end - 1]?.[e.id] ?? 0) })),
      LABEL_GAP,
      MARGIN.top + plotHeight,
    );
    for (const [id, offset] of offsets) labelOffsets.set(id, offset);
  }

  return (
    <figure className="chart" aria-label={label} {...IGNORE_TOUCH}>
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
            width={52}
            label={{
              value: mode === "points" ? "勝ち点" : "順位",
              angle: -90,
              position: "insideLeft",
              style: { textAnchor: "middle" },
              fill: "var(--ink-muted)",
              fontSize: 12,
              className: "axis-title",
            }}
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
              active && typeof round === "number" ? (
                <CompareTooltip series={series} rankLines={rankLines} round={round} />
              ) : null
            }
            cursor={{ stroke: "var(--axis)", strokeWidth: 1 }}
          />
          {/* 順位ラインはクラブの線より奥に描く。押しても何も起きない */}
          {rankLines.map((line) => (
            <Line
              key={line.key}
              className={`rank-line rank-line-${line.category}-${line.rank}`}
              dataKey={line.key}
              name={line.name}
              type="linear"
              stroke="var(--ink-muted)"
              strokeWidth={1.5}
              strokeDasharray="3 3"
              dot={false}
              activeDot={false}
              isAnimationActive={false}
              style={{ pointerEvents: "none" }}
              label={(props) => {
                if (props.index !== (lineEnds.get(line.key) ?? 0) - 1) return null;
                const point = props.viewBox as { x?: number; y?: number } | undefined;
                const x = Number(point?.x ?? props.x ?? 0);
                const y = Number(point?.y ?? props.y ?? 0) + (labelOffsets.get(line.key) ?? 0);
                return (
                  <text
                    className="rank-line-label"
                    data-offset={labelOffsets.get(line.key) ?? 0}
                    x={x + 6}
                    y={y}
                    dominantBaseline="middle"
                    fill="var(--ink-muted)"
                    fontSize={chartTextSize(10, narrow)}
                    style={{ pointerEvents: "none" }}
                  >
                    {line.endLabel ?? line.name}
                  </text>
                );
              }}
            />
          ))}
          {series.map((s) => (
            <Line
              key={s.id}
              className={`club-line compare-line compare-line-${s.id}`}
              dataKey={s.id}
              name={seriesLabel(s)}
              type="linear"
              stroke={lightModeColor(s.club.color)}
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
                    fill={lightModeColor(s.club.color)}
                    fontSize={chartTextSize(11, narrow)}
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

/** その節まで消化している各項目の順位・勝ち点（項目の並び順）と、最後に順位ラインの値 */
export function CompareTooltip({
  series,
  rankLines,
  round,
}: {
  series: CompareSeries[];
  rankLines: RankLine[];
  round: number;
}) {
  const shown = series.flatMap((s) => {
    const standing = standingAt(s, round);
    return standing ? [{ s, standing }] : [];
  });
  const lines = rankLines.flatMap((line) => {
    const value = line.values[round - 1];
    return value === null || value === undefined ? [] : [{ line, value }];
  });
  if (shown.length === 0 && lines.length === 0) return null;
  return (
    <div className="chart-tooltip">
      <p className="chart-tooltip-title">第{round}節</p>
      {shown.length > 0 ? (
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
      ) : null}
      {lines.length > 0 ? (
        <ul className="chart-tooltip-lines">
          {lines.map(({ line, value }) => (
            <li key={line.key}>
              <span className="chart-tooltip-name">{line.name}</span>
              <span className="num">{formatLineValue(value)}</span>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

/** 線見本：グラフの線と同じ色・線の種類の短い線（色だけで見分けさせないため） */
export function LineSample({ color, dash }: { color: string; dash: string }) {
  return (
    <svg className="line-sample" width="28" height="10" viewBox="0 0 28 10" aria-hidden style={clubColorVars(color)}>
      <line x1="1" y1="5" x2="27" y2="5" stroke={lightModeColor(color)} strokeWidth="2.5" strokeDasharray={dash || undefined} />
    </svg>
  );
}

/** 順位ラインの線見本：グラフと同じ灰色の点線 */
export function RankLineSample() {
  return (
    <svg className="line-sample" width="28" height="10" viewBox="0 0 28 10" aria-hidden>
      <line x1="1" y1="5" x2="27" y2="5" stroke="var(--ink-muted)" strokeWidth="2" strokeDasharray="3 3" />
    </svg>
  );
}
