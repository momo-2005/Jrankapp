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
  chartTextSize,
  type ProgressMode,
} from "@/lib/chart";
import { useIsNarrow } from "@/lib/media";
import type { RoundMatches } from "@/lib/clubDetail";
import { clubColorVars, lightModeColor } from "@/lib/color";
import type { Club, StandingRow } from "@/lib/types";
import { IGNORE_TOUCH } from "@/lib/touch";
import { ClubRoundTooltip, resultDot } from "./ClubRoundMarks";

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
  height?: number;
  /**
   * クラブ詳細（1 クラブだけ）のとき、そのクラブの節ごとの終わった試合。渡すと、試合の無い節は点を打たず線を途切れさせ、
   * 試合のある節に結果の色の点を打ち、ツールチップにその節の試合を出す（spec 4 章 画面 3。AC151）
   */
  clubMatches?: RoundMatches;
  /**
   * 選んでいないクラブ（760px 未満の推移グラフだけ）。薄い灰色の細い線で、ほかの線の後ろに描く。
   * 右端ラベル・点・ツールチップは付けず、押しても反応しない（spec「全画面共通：スマホの画面」。AC166）
   */
  mutedClubs?: Club[];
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
  height = 380,
  clubMatches,
  mutedClubs = [],
}: Props) {
  // 右端のクラブ名の大きさ。760px 未満は 12px（AC174。並べる間隔 LABEL_GAP は 12px のままで重ならない）
  const endLabelSize = chartTextSize(11, useIsNarrow());
  const baseRows = toChartRows(progress, mode);
  // 試合の無い節は値を外す（null で線が途切れる）
  const rows: Array<Record<string, number | null>> = clubMatches
    ? baseRows.map((row) =>
        clubMatches.has(row.round)
          ? row
          : { ...Object.fromEntries(clubs.map((c) => [c.clubId, null])), round: row.round },
      )
    : baseRows;
  /** 右端ラベルを付ける行：各クラブの値のある最後の行 */
  const lastIndexOf = (clubId: string) => rows.findLastIndex((row) => row[clubId] != null);
  const clubsById = new Map(clubs.map((c) => [c.clubId, c]));
  const label = MODE_LABELS[mode];
  const axisEnd = roundAxisEnd(progress.length);

  // 目盛りは表示中のクラブにかかわらず全クラブの最大で決め、絞り込みで軸が動かないようにする
  const maxPoints = Math.max(0, ...(progress.at(-1) ?? []).map((r) => r.points));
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
  const labelOffsets = layoutEndLabels(
    clubs.map((club) => ({ id: club.clubId, y: toPixel(rows[lastIndexOf(club.clubId)]?.[club.clubId] ?? 0) })),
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
            content={({ active, label, payload }) =>
              clubMatches ? (
                active ? (
                  <ClubRoundTooltip
                    matches={clubMatches}
                    round={label}
                    footer={clubRoundFooter(progress, clubs[0]?.clubId, label)}
                  />
                ) : null
              ) : (
                <ChartTooltip
                  active={active}
                  label={label}
                  payload={payload}
                  progress={progress}
                  clubsById={clubsById}
                  highlightedClubId={highlightedClubId}
                  mode={mode}
                />
              )
            }
            cursor={{ stroke: "var(--axis)", strokeWidth: 1 }}
          />
          {mutedClubs.map((club) => (
            <Line
              key={`muted-${club.clubId}`}
              className={`club-line-muted club-line-muted-${club.clubId}`}
              dataKey={club.clubId}
              name={club.shortName}
              type="linear"
              stroke="var(--border)"
              strokeWidth={1}
              dot={false}
              activeDot={false}
              tooltipType="none"
              isAnimationActive={false}
              style={{ pointerEvents: "none" }}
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
                  clubMatches
                    ? resultDot(clubMatches, `dot-${club.clubId}`)
                    : emphasized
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
                  if (props.index !== lastIndexOf(club.clubId)) return null;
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
                      fontSize={endLabelSize}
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
};

/** その節の、表示中クラブの順位・勝ち点（順位順）。強調中のクラブがあればそのクラブだけ */
export function ChartTooltip({ active, label, payload, progress, clubsById, highlightedClubId, mode }: TooltipProps) {
  if (!active || !payload?.length || typeof label !== "number") return null;
  // 灰色の線（選んでいないクラブ）は clubsById に無いので入れない（AC166）
  const shown = new Set(payload.map((p) => String(p.dataKey)).filter((id) => clubsById.has(id)));
  const focus = highlightedClubId !== null && shown.has(highlightedClubId) ? highlightedClubId : null;
  const roundRows = progress[label - 1] ?? [];
  const standings = roundRows.filter((r) =>
    focus !== null ? r.clubId === focus : shown.has(r.clubId),
  );

  return (
    <div className="chart-tooltip">
      <p className="chart-tooltip-title">第{label}節</p>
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
    </div>
  );
}

/** クラブ詳細のツールチップの最後の行「3位 勝ち点29」 */
export function clubRoundFooter(progress: StandingRow[][], clubId: string | undefined, round: unknown): string | null {
  if (typeof round !== "number" || clubId === undefined) return null;
  const row = progress[round - 1]?.find((r) => r.clubId === clubId);
  return row ? `${row.rank}位 勝ち点${row.points}` : null;
}

/** ツールチップの首位との差：「首位まで 3点」、首位は「首位」 */
function gapLabel(gap: number): string {
  return gap === 0 ? "首位" : `首位まで ${gap}点`;
}
