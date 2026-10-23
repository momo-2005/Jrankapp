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
  layoutEndLabels,
  pointTicks,
  rankTicks,
  roundAxisEnd,
  roundTicks,
  toChartRows,
  type ChartMode,
} from "@/lib/chart";
import { clubColorVars } from "@/lib/color";
import { formatLineValue, type RankLine } from "@/lib/rankLines";
import type { Club, StandingRow } from "@/lib/types";

type Props = {
  progress: StandingRow[][];
  clubs: Club[];
  mode: ChartMode;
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
  /** 順位ライン（勝ち点推移のときだけ渡す）。強調・固定の対象にはしない */
  rankLines?: RankLine[];
  height?: number;
};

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
  rankLines = [],
  height = 380,
}: Props) {
  const rows = toChartRows(progress, mode);
  for (const line of rankLines) {
    rows.forEach((row, i) => {
      const value = line.values[i];
      if (value !== null && value !== undefined) row[line.key] = value;
    });
  }
  const clubsById = new Map(clubs.map((c) => [c.clubId, c]));
  const label = mode === "points" ? "勝ち点推移" : "順位推移";
  const axisEnd = roundAxisEnd(progress.length);

  // 目盛りは表示中のクラブにかかわらず全クラブの最大で決め、絞り込みで軸が動かないようにする
  // 順位ラインが上で切れないよう、横軸の範囲にあるラインの値も含める（spec 4 章 画面 1）
  const lineValues = rankLines.flatMap((line) => rows.map((row) => row[line.key]).filter((v) => v !== undefined));
  const maxPoints = Math.max(0, ...(progress.at(-1) ?? []).map((r) => r.points), ...lineValues);
  const yTicks = mode === "points" ? pointTicks(maxPoints) : rankTicks(clubCount);
  const yDomain: [number, number] =
    mode === "points" ? [0, yTicks.at(-1)!] : [1, Math.max(clubCount, 1)];

  // 右端ラベルの重なり回避。描画前に Recharts の座標が分からないので、余白と軸の高さから見積もる
  const plotHeight = height - MARGIN.top - MARGIN.bottom - X_AXIS_HEIGHT;
  const toPixel = (value: number) => {
    const [min, max] = yDomain;
    const ratio = max === min ? 0 : (value - min) / (max - min);
    return MARGIN.top + (mode === "points" ? 1 - ratio : ratio) * plotHeight;
  };
  const lastRow = rows.at(-1);
  const labelOffsets = layoutEndLabels(
    [
      ...clubs.map((club) => ({ id: club.clubId, y: toPixel(lastRow?.[club.clubId] ?? 0) })),
      ...rankLines
        .filter((line) => lastRow?.[line.key] !== undefined)
        .map((line) => ({ id: line.key, y: toPixel(lastRow![line.key]) })),
    ],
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
            content={({ active, label, payload }) => (
              <ChartTooltip
                active={active}
                label={label}
                payload={payload}
                progress={progress}
                clubsById={clubsById}
                highlightedClubId={highlightedClubId}
                rankLines={rankLines}
              />
            )}
            cursor={{ stroke: "var(--axis)", strokeWidth: 1 }}
          />
          {/* 順位ラインはクラブの線より奥に描く。押しても何も起きない */}
          {rankLines.map((line) => (
            <Line
              key={line.key}
              className={`rank-line rank-line-${line.rank}`}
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
                if (props.index !== rows.length - 1) return null;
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
                    fontSize={10}
                    style={{ pointerEvents: "none" }}
                  >
                    {line.label}
                  </text>
                );
              }}
            />
          ))}
          {orderedClubs.map((club) => {
            const dimmed = isDimmed(club.clubId);
            return (
              <Line
                key={club.clubId}
                className={`club-line club-line-${club.clubId}`}
                dataKey={club.clubId}
                name={club.shortName}
                type="linear"
                stroke={club.color}
                strokeWidth={highlightedClubId === club.clubId || isFavorite(club.clubId) ? 3 : 2}
                strokeOpacity={dimmed ? 0.15 : 1}
                dot={false}
                activeDot={dimmed ? false : { r: 4 }}
                isAnimationActive={false}
                onMouseEnter={() => onHighlight?.(club.clubId)}
                onMouseLeave={() => onHighlight?.(null)}
                onClick={() => onSelectClub?.(club.clubId)}
                style={{ ...clubColorVars(club.color), ...(onSelectClub ? { cursor: "pointer" } : {}) }}
                label={(props) => {
                  if (props.index !== rows.length - 1) return null;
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
                      fill={club.color}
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
  rankLines: RankLine[];
};

/** その節の、表示中クラブの順位・勝ち点（順位順）。強調中のクラブがあればそのクラブだけ */
export function ChartTooltip({ active, label, payload, progress, clubsById, highlightedClubId, rankLines }: TooltipProps) {
  if (!active || !payload?.length || typeof label !== "number") return null;
  const shown = new Set(payload.map((p) => String(p.dataKey)));
  const focus = highlightedClubId !== null && shown.has(highlightedClubId) ? highlightedClubId : null;
  const standings = (progress[label - 1] ?? []).filter((r) =>
    focus !== null ? r.clubId === focus : shown.has(r.clubId),
  );
  // 順位ラインは強調の有無にかかわらず最後に区切って出す
  const lines = rankLines.flatMap((line) => {
    const value = line.values[label - 1];
    return value === null || value === undefined ? [] : [{ line, value }];
  });

  return (
    <div className="chart-tooltip">
      <p className="chart-tooltip-title">第{label}節</p>
      {/* クラブを全解除しているときは、順位ラインだけを出す */}
      {standings.length > 0 ? (
        <ol className={standings.length > 10 ? "chart-tooltip-list two-columns" : "chart-tooltip-list"}>
        {standings.map((row) => {
          const club = clubsById.get(row.clubId);
          return (
            <li key={row.clubId}>
              <span className="swatch" style={club ? clubColorVars(club.color) : undefined} aria-hidden />
              <span className="chart-tooltip-name">{club?.shortName ?? row.clubId}</span>
              <span className="num">{row.rank}位</span>
              <span className="num">{row.points}点</span>
            </li>
          );
        })}
        </ol>
      ) : null}
      {lines.length > 0 ? (
        <ul className="chart-tooltip-lines">
          {lines.map(({ line, value }) => (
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
