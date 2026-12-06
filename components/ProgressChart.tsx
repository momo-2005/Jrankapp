"use client";

import type { KeyboardEvent } from "react";
import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  gapToLeader,
  layoutEndLabels,
  maxGap,
  pointTicks,
  rankTicks,
  roundAxisEnd,
  roundTicks,
  toChartRows,
  type ProgressMode,
} from "@/lib/chart";
import { clubColorVars, lightModeColor } from "@/lib/color";
import type { PastLine } from "@/lib/pastView";
import { formatLineValue } from "@/lib/rankLines";
import type { Club, StandingRow } from "@/lib/types";
import { IGNORE_TOUCH } from "@/lib/touch";

type Props = {
  progress: StandingRow[][];
  clubs: Club[];
  mode: ProgressMode;
  /** 順位軸の下端（カテゴリのクラブ数） */
  clubCount: number;
  highlightedClubId?: string | null;
  onHighlight?: (clubId: string | null) => void;
  /** 線・右端ラベルを押したとき（強調の固定の切り替え） */
  onSelectClub?: (clubId: string) => void;
  /** 縦の補助線を引く節（画面 2 のスライダーと連動） */
  markerRound?: number;
  /** お気に入りのクラブ。線を少し太くして手前に描く */
  favoriteClubIds?: ReadonlySet<string>;
  /** 「過去と比較」で重ねる昇格・優勝ライン（勝ち点推移のときだけ渡す。spec 4 章 画面 1。AC148） */
  pastLines?: readonly PastLine[];
  height?: number;
};

const MODE_LABELS: Record<ProgressMode, string> = {
  points: "勝ち点推移",
  rank: "順位推移",
  gap: "首位との差",
};

/** 縦軸の名前（spec 4 章 画面 1「縦軸の名前」。AC117） */
export const Y_AXIS_LABELS: Record<ProgressMode, string> = {
  points: "勝ち点",
  rank: "順位",
  gap: "首位との差（点）",
};

/** 強調中のクラブの線に付ける点の半径（AC117） */
const DOT_RADIUS = 3;

const MARGIN = { top: 8, right: 64, bottom: 8, left: 0 };
/** Recharts の XAxis の既定の高さ */
const X_AXIS_HEIGHT = 30;
/** 右端ラベルどうしの上下の最小間隔（spec 4 章 画面 1） */
const LABEL_GAP = 12;

export function ProgressChart({
  progress,
  clubs,
  mode,
  clubCount,
  highlightedClubId = null,
  onHighlight,
  onSelectClub,
  markerRound,
  favoriteClubIds,
  pastLines = [],
  height = 380,
}: Props) {
  const lines = mode === "points" ? pastLines : [];
  const clubsById = new Map(clubs.map((c) => [c.clubId, c]));
  const label = lines.length > 0 ? "過去と比較" : MODE_LABELS[mode];
  // ラインはシーズンの最後まで引く：横軸の右端は、消化済みの最大節とラインの値のある最後の節の大きい方（AC148）
  const lineEnds = new Map(lines.map((line) => [line.key, line.values.findLastIndex((v) => v !== null) + 1] as const));
  const axisEnd = Math.max(roundAxisEnd(progress.length), ...lineEnds.values());
  const rows = toChartRows(progress, mode);
  if (lines.length > 0) {
    for (let round = rows.length + 1; round <= axisEnd; round++) rows.push({ round } as (typeof rows)[number]);
    for (const line of lines) {
      rows.forEach((row, i) => {
        const value = line.values[i];
        if (value !== null && value !== undefined) row[line.key] = value;
      });
    }
  }
  /** クラブの線の右端（消化済みの最大節）の行 */
  const lastClubIndex = progress.length - 1;

  // 目盛りは表示中のクラブにかかわらず全クラブの最大で決め、絞り込みで軸が動かないようにする。ラインの値も含める
  const maxPoints = Math.max(
    0,
    ...(progress.at(-1) ?? []).map((r) => r.points),
    ...lines.flatMap((line) => line.values.filter((v): v is number => v !== null)),
  );
  // 首位との差は勝ち点と同じ目盛りの規則で、0 を上にする（spec 4 章 画面 1）
  const yTicks =
    mode === "points" ? pointTicks(maxPoints) : mode === "gap" ? pointTicks(maxGap(progress)) : rankTicks(clubCount);
  const yDomain: [number, number] = mode === "rank" ? [1, Math.max(clubCount, 1)] : [0, yTicks.at(-1)!];

  // 右端ラベルの重なり回避。描画前に Recharts の座標が分からないので、余白と軸の高さから見積もる
  const plotHeight = height - MARGIN.top - MARGIN.bottom - X_AXIS_HEIGHT;
  const toPixel = (value: number) => {
    const [min, max] = yDomain;
    const ratio = max === min ? 0 : (value - min) / (max - min);
    return MARGIN.top + (mode === "points" ? 1 - ratio : ratio) * plotHeight;
  };
  const lastRow = rows[lastClubIndex];
  const labelOffsets = layoutEndLabels(
    clubs.map((club) => ({ id: club.clubId, y: toPixel(lastRow?.[club.clubId] ?? 0) })),
    LABEL_GAP,
    MARGIN.top + plotHeight,
  );
  // ラインの右端ラベル（クラブの線とは終わる節が違うので、ラインどうしで重ならないようにする）
  const lineLabelOffsets = layoutEndLabels(
    lines.map((line) => ({ id: line.key, y: toPixel(rows[(lineEnds.get(line.key) ?? 1) - 1]?.[line.key] ?? 0) })),
    LABEL_GAP,
    MARGIN.top + plotHeight,
  );

  const pinKeyDown = (clubId: string) => (event: KeyboardEvent<SVGTextElement>) => {
    if (event.key !== "Enter" && event.key !== " ") return;
    event.preventDefault();
    onSelectClub?.(clubId);
  };

  // SVG は後に描いたものが手前に来るので、お気に入りの線を最後に並べる
  const isFavorite = (clubId: string) => favoriteClubIds?.has(clubId) ?? false;
  const orderedClubs = [...clubs].sort((a, b) => Number(isFavorite(a.clubId)) - Number(isFavorite(b.clubId)));

  const isDimmed = (clubId: string) => highlightedClubId !== null && highlightedClubId !== clubId;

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
              value: Y_AXIS_LABELS[mode],
              angle: -90,
              position: "insideLeft",
              style: { textAnchor: "middle" },
              fill: "var(--ink-muted)",
              fontSize: 12,
              className: "axis-title",
            }}
            allowDecimals={false}
            reversed={mode !== "points"}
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
            content={({ active, label, payload }) => (
              <ChartTooltip
                active={active}
                label={label}
                payload={payload}
                progress={progress}
                clubsById={clubsById}
                highlightedClubId={highlightedClubId}
                mode={mode}
                pastLines={lines}
              />
            )}
            cursor={{ stroke: "var(--axis)", strokeWidth: 1 }}
          />
          {/* 昇格・優勝ラインはクラブの線より奥に描く。押しても何も起きない（AC148） */}
          {lines.map((line) => (
            <Line
              key={line.key}
              className={`rank-line past-line past-line-${line.rank}`}
              dataKey={line.key}
              name={line.label}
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
                const y = Number(point?.y ?? props.y ?? 0) + (lineLabelOffsets.get(line.key) ?? 0);
                return (
                  <text
                    className="rank-line-label"
                    x={x + 6}
                    y={y}
                    dominantBaseline="middle"
                    fill="var(--ink-muted)"
                    fontSize={10}
                    style={{ pointerEvents: "none" }}
                  >
                    {line.short}
                  </text>
                );
              }}
            />
          ))}
          {orderedClubs.map((club) => {
            const dimmed = isDimmed(club.clubId);
            const color = lightModeColor(club.color);
            const emphasized = highlightedClubId === club.clubId;
            return (
              <Line
                key={club.clubId}
                className={`club-line club-line-${club.clubId}`}
                dataKey={club.clubId}
                name={club.shortName}
                type="linear"
                stroke={color}
                strokeWidth={emphasized || isFavorite(club.clubId) ? 3 : 2}
                strokeOpacity={dimmed ? 0.15 : 1}
                dot={
                  emphasized
                    ? (props: { cx?: number; cy?: number; index?: number }) =>
                        props.cx == null || props.cy == null ? (
                          <g key={`dot-${club.clubId}-${props.index}`} />
                        ) : (
                          <circle
                            key={`dot-${club.clubId}-${props.index}`}
                            className="club-dot"
                            cx={props.cx}
                            cy={props.cy}
                            r={DOT_RADIUS}
                            fill={color}
                            style={clubColorVars(club.color)}
                          />
                        )
                    : false
                }
                activeDot={dimmed ? false : { r: 4 }}
                isAnimationActive={false}
                onMouseEnter={() => onHighlight?.(club.clubId)}
                onMouseLeave={() => onHighlight?.(null)}
                onClick={() => onSelectClub?.(club.clubId)}
                style={{ ...clubColorVars(club.color), ...(onSelectClub ? { cursor: "pointer" } : {}) }}
                label={(props) => {
                  if (props.index !== lastClubIndex) return null;
                  const point = props.viewBox as { x?: number; y?: number } | undefined;
                  const x = Number(point?.x ?? props.x ?? 0);
                  const y = Number(point?.y ?? props.y ?? 0) + (labelOffsets.get(club.clubId) ?? 0);
                  return (
                    <text
                      className={`end-label end-label-${club.clubId}`}
                      data-offset={labelOffsets.get(club.clubId) ?? 0}
                      x={x + 6}
                      y={y}
                      dominantBaseline="middle"
                      fill={color}
                      fillOpacity={dimmed ? 0.2 : 1}
                      fontSize={11}
                      fontWeight={700}
                      style={{ ...clubColorVars(club.color), ...(onSelectClub ? { cursor: "pointer" } : {}) }}
                      {...(onSelectClub
                        ? {
                            role: "button",
                            tabIndex: 0,
                            "aria-label": `${club.name}の強調を固定`,
                            "aria-pressed": highlightedClubId === club.clubId,
                            onKeyDown: pinKeyDown(club.clubId),
                            onFocus: () => onHighlight?.(club.clubId),
                            onBlur: () => onHighlight?.(null),
                          }
                        : {})}
                      onMouseEnter={() => onHighlight?.(club.clubId)}
                      onMouseLeave={() => onHighlight?.(null)}
                      onClick={() => onSelectClub?.(club.clubId)}
                    >
                      {club.shortName}
                    </text>
                  );
                }}
              />
            );
          })}
        </LineChart>
      </ResponsiveContainer>
    </figure>
  );
}

type TooltipProps = {
  active?: boolean;
  label?: unknown;
  payload?: ReadonlyArray<{ dataKey?: unknown }>;
  progress: StandingRow[][];
  clubsById: Map<string, Club>;
  highlightedClubId: string | null;
  mode: ProgressMode;
  /** 「過去と比較」のライン。クラブの行の後ろに区切って出す（AC148） */
  pastLines?: readonly PastLine[];
};

/** その節の、表示中クラブの順位・勝ち点（順位順）。強調中のクラブがあればそのクラブだけ */
export function ChartTooltip({
  active,
  label,
  payload,
  progress,
  clubsById,
  highlightedClubId,
  mode,
  pastLines = [],
}: TooltipProps) {
  if (!active || !payload?.length || typeof label !== "number") return null;
  const shown = new Set(payload.map((p) => String(p.dataKey)));
  const focus = highlightedClubId !== null && shown.has(highlightedClubId) ? highlightedClubId : null;
  const roundRows = progress[label - 1] ?? [];
  const standings = roundRows.filter((r) =>
    focus !== null ? r.clubId === focus : shown.has(r.clubId),
  );

  // 消化済みの最大節より後の節は、ラインの行だけ（AC148）
  const lineRows = pastLines.flatMap((line) => {
    const value = line.values[label - 1];
    return value === null || value === undefined ? [] : [{ line, value }];
  });
  if (standings.length === 0 && lineRows.length === 0) return null;

  return (
    <div className="chart-tooltip">
      <p className="chart-tooltip-title">第{label}節</p>
      {standings.length > 0 ? (
        <ol className={standings.length > 10 ? "chart-tooltip-list two-columns" : "chart-tooltip-list"}>
          {standings.map((row) => {
            const club = clubsById.get(row.clubId);
            return (
              <li key={row.clubId}>
                <span className="swatch" style={club ? clubColorVars(club.color) : undefined} aria-hidden />
                <span className="chart-tooltip-name">{club?.shortName ?? row.clubId}</span>
                <span className="num">{row.rank}位</span>
                {mode === "gap" ? (
                  <span className="num">{gapLabel(gapToLeader(roundRows, row))}</span>
                ) : (
                  <span className="num">{row.points}点</span>
                )}
              </li>
            );
          })}
        </ol>
      ) : null}
      {lineRows.length > 0 ? (
        <ul className="chart-tooltip-lines">
          {lineRows.map(({ line, value }) => (
            <li key={line.key}>
              <span className="chart-tooltip-name">{line.label}</span>
              <span className="num">{formatLineValue(value)}</span>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

/** ツールチップの首位との差：「首位まで 3点」、首位は「首位」 */
function gapLabel(gap: number): string {
  return gap === 0 ? "首位" : `首位まで ${gap}点`;
}
