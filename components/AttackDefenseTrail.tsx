"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { ResponsiveContainer, Scatter, ScatterChart, XAxis, YAxis, usePlotArea, useXAxisScale, useYAxisScale } from "recharts";
import { twoDecimals } from "@/lib/attackDefense";
import type { AttackTrail, TrailPoint } from "@/lib/attackTrail";
import { CATEGORY_LABELS } from "@/lib/config";
import { LABEL_FONT_SIZE, labelWidth, nearestOnBox, placeLabels } from "@/lib/labelPlacement";
import { chartTextSize } from "@/lib/chart";
import { useIsNarrow } from "@/lib/media";
import { seasonLabel, SEASONS } from "@/lib/seasons";
import { IGNORE_TOUCH } from "@/lib/touch";

type Props = {
  trail: AttackTrail;
  /** 自クラブのクラブカラー（いま見ているシーズンの点とラベル） */
  color: string;
};

const HEIGHT = 300;
const MARGIN = { top: 12, right: 16, bottom: 24, left: 8 };
const EMPTY_SHAPE = () => <g />;
/** 点の半径：いま見ているシーズン・ほかのシーズン（spec） */
const R_CURRENT = 6;
const R_OTHER = 4;
/** タップしやすい見えない当たり判定の半径・フォーカスの輪の点の縁からの距離・ツールチップと点の縁の間（spec） */
const R_HIT = 12;
const RING_GAP = 3;
const TOOLTIP_GAP = 8;
/** 弧のふくらみ（2 点の距離に対する割合）と、真ん中の矢じりの長さ・幅（spec「矢印」） */
const BULGE = 0.2;
const HEAD_LENGTH = 9;
const HEAD_WIDTH = 8;

const STEP = 0.5;
/** 始まりから端まで 0.5 刻みの目盛り */
const ticksBetween = (start: number, end: number) =>
  Array.from({ length: Math.round((end - start) / STEP) + 1 }, (_, i) => start + i * STEP);

const pointLabel = (p: TrailPoint) => `${seasonLabel(p.season)} ${CATEGORY_LABELS[p.category]}`;

/** シーズンの古い順の位置（SEASONS は新しい順） */
const seasonAge = (season: string) => -SEASONS.indexOf(season);

/** ラベルを決める順：平均得点の小さい順 → 平均失点の小さい順 → シーズンの古い順（spec） */
const byPlacementOrder = (a: TrailPoint, b: TrailPoint) =>
  a.scored - b.scored || a.conceded - b.conceded || seasonAge(a.season) - seasonAge(b.season);

/** 攻撃と守備の推移（spec 4 章 画面 3「過去の順位表」）。自クラブの各シーズンの位置を古い順に矢印でつなぐ */
export function AttackDefenseTrail({ trail, color }: Props) {
  // ツールチップを出す理由ごとに持つ：マウスのホバー・キーボードのフォーカス・タップ（クリック）で固定。値はシーズン
  const [hovered, setHovered] = useState<string | null>(null);
  const [focused, setFocused] = useState<string | null>(null);
  const [pinned, setPinned] = useState<string | null>(null);
  const [figure, setFigure] = useState<HTMLElement | null>(null);

  // タップで固定したツールチップは、ほかの場所を押す・Esc で閉じる。
  // クリックではフォーカスが点に移らないので、Esc は document で受ける
  useEffect(() => {
    if (pinned === null) return;
    const onDown = (e: PointerEvent) => {
      if (!(e.target instanceof Element) || !e.target.closest(".attack-trail-point, .attack-trail-hit")) setPinned(null);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setPinned(null);
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [pinned]);

  const hover: Hover = {
    active: pinned ?? focused ?? hovered,
    container: figure,
    onEnter: setHovered,
    onLeave: (season) => setHovered((v) => (v === season ? null : v)),
    onFocus: (season) => {
      // キーボードで別の点へ移ったら、固定していたツールチップは外す
      setPinned(null);
      setFocused(season);
    },
    onBlur: (season) => setFocused((v) => (v === season ? null : v)),
    onTap: (season) => setPinned((v) => (v === season ? null : season)),
  };

  return (
    <div>
      <h3 className="category-rank-heading">攻撃と守備の推移</h3>
      <p className="attack-trail-note">右ほど得点が多く、上ほど失点が少ないシーズンです</p>
      <figure
        ref={setFigure}
        className="season-trends-chart attack-trail-figure"
        aria-label="攻撃と守備の推移"
        onKeyDown={(e) => {
          if (e.key !== "Escape") return;
          setPinned(null);
          setFocused(null);
          setHovered(null);
        }}
        {...IGNORE_TOUCH}
      >
        <ResponsiveContainer width="100%" height={HEIGHT} initialDimension={{ width: 360, height: HEIGHT }}>
          <ScatterChart margin={MARGIN}>
            <XAxis
              type="number"
              dataKey="scored"
              domain={[trail.xMin, trail.xMax]}
              ticks={ticksBetween(trail.xMin, trail.xMax)}
              allowDataOverflow
              stroke="var(--axis)"
              tick={{ fill: "var(--ink-muted)", fontSize: 12 }}
              label={{ value: "1試合平均得点", position: "insideBottomRight", offset: -12, fill: "var(--ink-muted)", fontSize: 12 }}
            />
            {/* 失点は少ない方が上（spec） */}
            <YAxis
              type="number"
              dataKey="conceded"
              domain={[trail.yMin, trail.yMax]}
              ticks={ticksBetween(trail.yMin, trail.yMax)}
              allowDataOverflow
              reversed
              width={40}
              stroke="var(--axis)"
              tick={{ fill: "var(--ink-muted)", fontSize: 12 }}
              label={{ value: "1試合平均失点", angle: -90, position: "insideLeft", fill: "var(--ink-muted)", fontSize: 12 }}
            />
            {/* 軸のスケールを作らせるための登録だけ。点・矢印・ラベルは TrailMarks がまとめて描く */}
            <Scatter data={trail.points} shape={EMPTY_SHAPE} isAnimationActive={false} />
            <TrailMarks trail={trail} color={color} hover={hover} />
          </ScatterChart>
        </ResponsiveContainer>
      </figure>
    </div>
  );
}

type Located = { point: TrailPoint; x: number; y: number; r: number };

/** ツールチップの状態と、点から呼ぶ操作 */
type Hover = {
  /** ツールチップを出すシーズン */
  active: string | null;
  /** ツールチップ（HTML）を出す先。SVG の外に出すためポータルを使う */
  container: HTMLElement | null;
  onEnter: (season: string) => void;
  onLeave: (season: string) => void;
  onFocus: (season: string) => void;
  onBlur: (season: string) => void;
  onTap: (season: string) => void;
};

/** 2 点を結ぶ弧と、その真ん中の矢じり（spec「矢印」）。円が重なって引く余地が無ければ null */
function arc(from: Located, to: Located) {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const len = Math.hypot(dx, dy);
  if (len <= from.r + to.r) return null;
  const ux = dx / len;
  const uy = dy / len;
  // 進む向きの右側（画面で時計回りに 90°）＝ (−uy, ux)
  const cx = (from.x + to.x) / 2 - uy * len * BULGE;
  const cy = (from.y + to.y) / 2 + ux * len * BULGE;
  // 2 次ベジェの t = 0.5 の点と、そこでの向き（＝2 点を結ぶ向き）
  const mx = 0.25 * from.x + 0.5 * cx + 0.25 * to.x;
  const my = 0.25 * from.y + 0.5 * cy + 0.25 * to.y;
  const tip = { x: mx + (ux * HEAD_LENGTH) / 2, y: my + (uy * HEAD_LENGTH) / 2 };
  const base = { x: mx - (ux * HEAD_LENGTH) / 2, y: my - (uy * HEAD_LENGTH) / 2 };
  const side = { x: (-uy * HEAD_WIDTH) / 2, y: (ux * HEAD_WIDTH) / 2 };
  const f = (n: number) => n.toFixed(2);
  return {
    path: `M${f(from.x)},${f(from.y)} Q${f(cx)},${f(cy)} ${f(to.x)},${f(to.y)}`,
    head: [tip, { x: base.x + side.x, y: base.y + side.y }, { x: base.x - side.x, y: base.y - side.y }]
      .map((p) => `${f(p.x)},${f(p.y)}`)
      .join(" "),
  };
}

function TrailMarks({ trail, color, hover }: Props & { hover: Hover }) {
  const xScale = useXAxisScale();
  const yScale = useYAxisScale();
  const area = usePlotArea();
  // ラベルの大きさ。760px 未満は 12px にして、置き場所の計算も同じ大きさで行う（AC174）
  const labelSize = chartTextSize(LABEL_FONT_SIZE, useIsNarrow());
  if (!xScale || !yScale || !area) return null;

  const at = (p: { scored: number; conceded: number }) => {
    const x = xScale(p.scored);
    const y = yScale(p.conceded);
    return x === undefined || y === undefined ? null : { x, y };
  };
  const located: Located[] = trail.points.flatMap((point) => {
    const pos = at(point);
    return pos ? [{ point, ...pos, r: point.current ? R_CURRENT : R_OTHER }] : [];
  });
  const placements = placeLabels(
    [...located]
      .sort((a, b) => byPlacementOrder(a.point, b.point))
      .map(({ point, x, y, r }) => ({
        id: point.season,
        x,
        y,
        r,
        width: labelWidth(pointLabel(point), labelSize),
        height: labelSize,
      })),
    area,
    labelSize,
  );

  const shown = located.find(({ point }) => point.season === hover.active);
  const side = shown && shown.x < area.x + area.width / 2 ? "right" : "left";

  return (
    <g className="attack-trail">
      {shown && hover.container && createPortal(<TrailTooltip at={shown} side={side} />, hover.container)}
      {/* 古い順に隣どうしを弧でつなぎ、弧の真ん中に向きを示す矢じり。点とラベルより下に描く */}
      {located.slice(1).map((to, i) => {
        const from = located[i];
        const drawn = arc(from, to);
        if (!drawn) return null;
        return (
          <g key={`${from.point.season}-${to.point.season}`} className="attack-trail-segment" opacity={to.point.fade} aria-hidden>
            <path className="attack-trail-arrow" d={drawn.path} fill="none" stroke="var(--ink-muted)" strokeWidth={1.5} />
            <polygon className="attack-trail-head" points={drawn.head} fill="var(--ink-muted)" />
          </g>
        );
      })}
      {/* タップしやすいよう、見えない大きめの当たり判定。全部の点の本体より下にまとめて描き、
          近い点どうしでも、見えている点の上ではその点が必ず反応するようにする */}
      <g className="attack-trail-hits" aria-hidden>
        {located.map(({ point, x, y }) => (
          <circle
            key={point.season}
            className="attack-trail-hit"
            data-season={point.season}
            cx={x}
            cy={y}
            r={R_HIT}
            onPointerEnter={(e) => {
              if (e.pointerType === "mouse") hover.onEnter(point.season);
            }}
            onPointerLeave={(e) => {
              if (e.pointerType === "mouse") hover.onLeave(point.season);
            }}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => hover.onTap(point.season)}
          />
        ))}
      </g>
      {located.map(({ point, x, y, r }) => {
        const { box, leader } = placements.get(point.season)!;
        const end = nearestOnBox(box, x, y);
        const tint = point.current ? color : "var(--ink-muted)";
        return (
          <g
            key={point.season}
            className={`attack-trail-point${point.current ? " attack-trail-current" : ""}${point.settled ? "" : " attack-trail-partial"}`}
            data-season={point.season}
            role="img"
            aria-label={`${pointLabel(point)} 平均得点 ${twoDecimals(point.scored)} 平均失点 ${twoDecimals(point.conceded)}`}
            tabIndex={0}
            onPointerEnter={(e) => {
              if (e.pointerType === "mouse") hover.onEnter(point.season);
            }}
            onPointerLeave={(e) => {
              if (e.pointerType === "mouse") hover.onLeave(point.season);
            }}
            // 押したときにはフォーカスを移さない（フォーカスとタップの開け閉めが取り合わないように）
            onMouseDown={(e) => e.preventDefault()}
            onFocus={() => hover.onFocus(point.season)}
            onBlur={() => hover.onBlur(point.season)}
            onClick={() => hover.onTap(point.season)}
          >
            {/* キーボードのフォーカスの輪 */}
            <circle className="attack-trail-ring" cx={x} cy={y} r={r + RING_GAP} />
            {leader && <line x1={x} y1={y} x2={end.x} y2={end.y} stroke={tint} strokeWidth={1} aria-hidden />}
            {/* 途中のシーズンは中を塗らない丸（枠線 2px）。見ているシーズン以外は古いほど薄く */}
            <circle
              className="attack-trail-dot"
              cx={x}
              cy={y}
              r={r}
              fill={point.settled ? tint : "var(--bg)"}
              stroke={tint}
              strokeWidth={point.settled ? 0 : 2}
              opacity={point.current ? 1 : point.fade}
            />
            {/* 線が重なっても読めるよう、背景色の縁取りを先に塗る（paint-order） */}
            <text
              className="attack-trail-label"
              x={box.x}
              y={box.y + box.height / 2}
              dominantBaseline="middle"
              fontSize={labelSize}
              fontWeight={point.current ? 700 : 400}
              fill={tint}
              stroke="var(--bg)"
              strokeWidth={3}
              strokeLinejoin="round"
              paintOrder="stroke"
              aria-hidden
            >
              {pointLabel(point)}
            </text>
          </g>
        );
      })}
    </g>
  );
}

/** 点の横に出すツールチップ（spec「ツールチップ」）。読み上げ名と重複するので aria-hidden */
function TrailTooltip({ at, side }: { at: Located; side: "right" | "left" }) {
  const { point, x, y, r } = at;
  const offset = r + TOOLTIP_GAP;
  return (
    <div
      className={`chart-tooltip scatter-tooltip scatter-tooltip-${side} attack-trail-tooltip`}
      aria-hidden
      style={{ left: side === "right" ? x + offset : x - offset, top: y }}
    >
      <p className="chart-tooltip-title">{pointLabel(point)}</p>
      <p className="scatter-tooltip-row">
        {point.rank}位{point.settled ? "" : `（第${point.round}節時点）`}
      </p>
      <p className="scatter-tooltip-row">
        {point.played}試合 {point.won}勝{point.drawn}分{point.lost}敗 勝ち点 {point.points}
      </p>
      <p className="scatter-tooltip-row">1試合平均得点 {twoDecimals(point.scored)}</p>
      <p className="scatter-tooltip-row">1試合平均失点 {twoDecimals(point.conceded)}</p>
    </div>
  );
}
