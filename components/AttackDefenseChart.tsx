"use client";

import Link from "next/link";
import { useState } from "react";
import { createPortal } from "react-dom";
import {
  ReferenceArea,
  ReferenceLine,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  XAxis,
  YAxis,
  usePlotArea,
  useXAxisScale,
  useYAxisScale,
} from "recharts";
import { attackDefense, axisTicks, twoDecimals, type AttackDefensePoint } from "@/lib/attackDefense";
import { clubColorVars } from "@/lib/color";
import { useFavorites } from "@/lib/favorites";
import type { SeasonData } from "@/lib/types";
import { IGNORE_TOUCH } from "@/lib/touch";
import { LABEL_FONT_SIZE, labelWidth, nearestOnBox, placeLabels } from "@/lib/labelPlacement";

type Props = {
  data: SeasonData;
  /** 画面 1 の URL。詳細ページへのリンクの土台 */
  basePath: string;
  height?: number;
};

const QUADRANTS = [
  { name: "攻守とも上位", right: true, top: true, position: "insideTopRight" },
  { name: "守備型", right: false, top: true, position: "insideTopLeft" },
  { name: "攻撃型", right: true, top: false, position: "insideBottomRight" },
  { name: "攻守とも下位", right: false, top: false, position: "insideBottomLeft" },
] as const;

const EMPTY_SHAPE = () => <g />;

/** ツールチップと点の縁の間（spec「ツールチップ」） */
const TOOLTIP_GAP = 8;

/** ツールチップを出す位置（図の左上からの px） */
type TooltipAt = { point: AttackDefensePoint; x: number; y: number; r: number; side: "right" | "left" };

const MARGIN = { top: 16, right: 48, bottom: 24, left: 8 };

/** 攻撃と守備の散布図（spec 4 章「画面 1 の下：攻撃と守備の散布図」）。クラブ選択・スライダーには連動しない */
export function AttackDefenseChart({ data, basePath, height = 420 }: Props) {
  const { favorites } = useFavorites();
  // ホバー・フォーカス中のクラブ。位置と値は描くたびに今のデータ・大きさから引く（古い値を残さない）
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [hoveredData, setHoveredData] = useState(data);
  if (hoveredData !== data) {
    // シーズン・カテゴリが替わると点の DOM が消えて blur・mouseleave が来ないので、ここで消す
    setHoveredData(data);
    setHoveredId(null);
  }
  const [figure, setFigure] = useState<HTMLElement | null>(null);
  const chart = attackDefense(data);
  if (!chart) return null;

  const average = twoDecimals(chart.average);

  return (
    <section className="attack-defense" aria-labelledby="attack-defense-heading">
      <h2 id="attack-defense-heading">攻撃と守備</h2>
      <p className="attack-defense-note">
        右ほど得点が多く、上ほど失点が少ないクラブです（第{chart.round}節終了時点）
      </p>
      <figure ref={setFigure} className="attack-defense-chart" aria-label="攻撃と守備の散布図" {...IGNORE_TOUCH}>
        <ResponsiveContainer width="100%" height={height} initialDimension={{ width: 720, height }}>
          <ScatterChart margin={MARGIN}>
            <XAxis
              type="number"
              dataKey="scored"
              domain={[0, chart.xMax]}
              ticks={axisTicks(chart.xMax)}
              stroke="var(--axis)"
              tick={{ fill: "var(--ink-muted)", fontSize: 12 }}
              label={{ value: "1試合平均得点", position: "insideBottomRight", offset: -12, fill: "var(--ink-muted)", fontSize: 12 }}
            />
            {/* 失点は少ない方が上（spec） */}
            <YAxis
              type="number"
              dataKey="conceded"
              domain={[0, chart.yMax]}
              ticks={axisTicks(chart.yMax)}
              reversed
              width={40}
              stroke="var(--axis)"
              tick={{ fill: "var(--ink-muted)", fontSize: 12 }}
              label={{ value: "1試合平均失点", angle: -90, position: "insideLeft", fill: "var(--ink-muted)", fontSize: 12 }}
            />
            {/* 平均線で分けた 4 つの区画。名前はそれぞれの区画の外側の隅に出す（縦軸は反転しているので y が小さい方が上） */}
            {QUADRANTS.map((q) => (
              <ReferenceArea
                key={q.name}
                className="quadrant"
                x1={q.right ? chart.average : 0}
                x2={q.right ? chart.xMax : chart.average}
                y1={q.top ? 0 : chart.average}
                y2={q.top ? chart.average : chart.yMax}
                fill="none"
                stroke="none"
                ifOverflow="hidden"
                label={{ value: q.name, position: q.position, fill: "var(--ink-muted)", fontSize: 11 }}
              />
            ))}
            <ReferenceLine
              className="average-line average-line-x"
              x={chart.average}
              stroke="var(--axis)"
              strokeDasharray="4 3"
              label={{ value: `平均 ${average}`, position: "insideTopLeft", fill: "var(--ink-muted)", fontSize: 11 }}
            />
            <ReferenceLine
              className="average-line average-line-y"
              y={chart.average}
              stroke="var(--axis)"
              strokeDasharray="4 3"
              label={{ value: `平均 ${average}`, position: "insideBottomRight", fill: "var(--ink-muted)", fontSize: 11 }}
            />
            {/* 軸のスケールを作らせるための登録だけ。点と略称は ScatterPoints がまとめて描く */}
            <Scatter data={chart.points} shape={EMPTY_SHAPE} isAnimationActive={false} />
            <ScatterPoints
              points={chart.points}
              basePath={basePath}
              favorites={favorites}
              hoveredId={hoveredId}
              tooltipContainer={figure}
              onHover={setHoveredId}
              onLeave={(clubId) => setHoveredId((id) => (id === clubId ? null : id))}
            />
          </ScatterChart>
        </ResponsiveContainer>
      </figure>
    </section>
  );
}

/** 点の決める順：平均得点の小さい順 → 平均失点の小さい順 → clubId の昇順 */
const byPlacementOrder = (a: AttackDefensePoint, b: AttackDefensePoint) =>
  a.scored - b.scored || a.conceded - b.conceded || (a.club.clubId < b.club.clubId ? -1 : a.club.clubId > b.club.clubId ? 1 : 0);

/** 全点のピクセル位置から略称の置き場所をまとめて決めて描く（spec「略称の置き場所（重なり回避）」） */
function ScatterPoints({
  points,
  basePath,
  favorites,
  hoveredId,
  tooltipContainer,
  onHover,
  onLeave,
}: {
  points: AttackDefensePoint[];
  basePath: string;
  favorites: ReadonlySet<string>;
  hoveredId: string | null;
  /** ツールチップ（HTML）を出す先。SVG の外に出すためポータルを使う */
  tooltipContainer: HTMLElement | null;
  onHover: (clubId: string) => void;
  onLeave: (clubId: string) => void;
}) {
  const xScale = useXAxisScale();
  const yScale = useYAxisScale();
  const area = usePlotArea();
  if (!xScale || !yScale || !area) return null;

  const located = [...points].sort(byPlacementOrder).flatMap((point) => {
    const x = xScale(point.scored);
    const y = yScale(point.conceded);
    if (x === undefined || y === undefined) return [];
    const r = favorites.has(point.club.clubId) ? 8 : 6;
    return [{ point, x, y, r }];
  });
  const placements = placeLabels(
    located.map(({ point, x, y, r }) => ({
      id: point.club.clubId,
      x,
      y,
      r,
      width: labelWidth(point.club.shortName),
      height: LABEL_FONT_SIZE,
    })),
    area,
  );

  const hovered = located.find(({ point }) => point.club.clubId === hoveredId);
  const tooltipAt: TooltipAt | undefined = hovered && {
    ...hovered,
    side: hovered.x < area.x + area.width / 2 ? "right" : "left",
  };

  return (
    <g className="scatter-points">
      {tooltipAt && tooltipContainer && createPortal(<ScatterTooltip at={tooltipAt} />, tooltipContainer)}
      {located.map(({ point, x, y, r }) => {
        const { club } = point;
        const placement = placements.get(club.clubId)!;
        const { box } = placement;
        const end = nearestOnBox(box, x, y);
        const show = () => onHover(club.clubId);
        const hide = () => onLeave(club.clubId);
        const label = `${club.name} 平均得点 ${twoDecimals(point.scored)} 平均失点 ${twoDecimals(point.conceded)}`;
        return (
          <Link
            key={club.clubId}
            href={`${basePath}/clubs/${club.clubId}`}
            className={`scatter-point scatter-point-${club.clubId}`}
            aria-label={label}
            style={clubColorVars(club.color)}
            onMouseEnter={show}
            onMouseLeave={hide}
            onFocus={show}
            onBlur={hide}
          >
            {placement.leader && (
              <line className="scatter-leader" x1={x} y1={y} x2={end.x} y2={end.y} stroke={club.color} strokeWidth={1} aria-hidden />
            )}
            <circle cx={x} cy={y} r={r} fill={club.color} />
            <text
              x={box.x}
              y={box.y + box.height / 2}
              dominantBaseline="middle"
              fontSize={LABEL_FONT_SIZE}
              fontWeight={700}
              fill={club.color}
              aria-hidden
            >
              {club.shortName}
            </text>
          </Link>
        );
      })}
    </g>
  );
}

/** 点の横に出すツールチップ（spec「ツールチップ」）。読み上げ名と重複するので aria-hidden */
function ScatterTooltip({ at }: { at: TooltipAt }) {
  const { point, x, y, r, side } = at;
  const offset = r + TOOLTIP_GAP;
  return (
    <div
      className={`chart-tooltip scatter-tooltip scatter-tooltip-${side}`}
      aria-hidden
      style={{ left: side === "right" ? x + offset : x - offset, top: y }}
    >
      <p className="chart-tooltip-title">{point.club.name}</p>
      <p className="scatter-tooltip-row">1試合平均得点 {twoDecimals(point.scored)}</p>
      <p className="scatter-tooltip-row">1試合平均失点 {twoDecimals(point.conceded)}</p>
    </div>
  );
}
