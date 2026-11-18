"use client";

import { useEffect, useRef, useState } from "react";
import { BAND_ROWS, BAND_START, TOTAL_ROWS, type CategoryRankSeries } from "@/lib/categoryHistory";
import { CATEGORY_LABELS } from "@/lib/config";
import { seasonLabel } from "@/lib/seasons";
import { CATEGORIES } from "@/lib/types";

// 所属カテゴリと順位の推移（spec 4 章 画面 3）。J1〜J3 の帯を縦に積んだ 1 本の折れ線

/** サーバーの描画・幅を測る前の幅。測ったあとは実際の幅で描き直す（縮めて文字が潰れないように） */
const INITIAL_WIDTH = 720;
const H = 280;
const LEFT = 52;
const RIGHT = 16;
const TOP = 12;
const BOTTOM = 28;
const PLOT_H = H - TOP - BOTTOM;
/** 吹き出しを内側へ寄せる・下に出す境目（px） */
const EDGE = 90;

/** 縦の位置（1〜TOTAL_ROWS）→ SVG の y。1 がいちばん上 */
const yOf = (v: number) => TOP + ((v - 0.5) / TOTAL_ROWS) * PLOT_H;

export function CategoryRankChart({ series }: { series: CategoryRankSeries }) {
  const figureRef = useRef<HTMLElement>(null);
  const [width, setWidth] = useState(INITIAL_WIDTH);
  // 吹き出しを出す理由ごとに持つ：マウスのホバー・キーボードのフォーカス・タップ（クリック）で固定
  const [hovered, setHovered] = useState<number | null>(null);
  const [focused, setFocused] = useState<number | null>(null);
  const [pinned, setPinned] = useState<number | null>(null);

  useEffect(() => {
    const el = figureRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(([entry]) => {
      const w = Math.round(entry.contentRect.width);
      if (w > 0) setWidth(w);
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // タップ（クリック）で固定した吹き出しは、ほかの場所を押す・Esc で閉じる。
  // クリックではフォーカスが点に移らないので、Esc は document で受ける
  useEffect(() => {
    if (pinned === null) return;
    const onDown = (e: PointerEvent) => {
      if (!(e.target instanceof Element) || !e.target.closest(".cr-point")) setPinned(null);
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

  const { seasons, points, segments } = series;
  if (points.every((p) => p === null)) return null;
  const plotW = Math.max(1, width - LEFT - RIGHT);
  const xOf = (i: number) => LEFT + ((i + 0.5) / seasons.length) * plotW;
  const active = pinned ?? focused ?? hovered;
  const shown = active === null ? null : points[active];

  // 吹き出しの位置：左右の端では内側へ寄せ、上端に近い点では下に出す
  const tooltipStyle = (() => {
    if (!shown || active === null) return undefined;
    const x = xOf(active);
    const y = yOf(shown.y);
    const tx = x < EDGE ? "-12px" : x > width - EDGE ? "calc(-100% + 12px)" : "-50%";
    const ty = y < 40 ? "12px" : "calc(-100% - 10px)";
    return { left: `${x}px`, top: `${y}px`, transform: `translate(${tx}, ${ty})` };
  })();

  return (
    <figure
      ref={figureRef}
      className="category-rank-chart"
      aria-label="所属カテゴリと順位の推移"
      onKeyDown={(e) => {
        if (e.key !== "Escape") return;
        setPinned(null);
        setFocused(null);
        setHovered(null);
      }}
    >
      <svg viewBox={`0 0 ${width} ${H}`} width={width} height={H}>
        {/* 帯の境目と、帯のラベル・「1位」 */}
        {CATEGORIES.map((category) => {
          const start = BAND_START[category];
          return (
            <g key={category} className="cr-band">
              {start > 0 ? (
                <line x1={LEFT} x2={width - RIGHT} y1={yOf(start + 0.5)} y2={yOf(start + 0.5)} className="cr-band-line" />
              ) : null}
              <text x={4} y={yOf(start + BAND_ROWS[category] / 2 + 0.5)} className="cr-band-label">
                {CATEGORY_LABELS[category]}
              </text>
              <text x={LEFT - 6} y={yOf(start + 1)} className="cr-rank-tick" textAnchor="end">
                1位
              </text>
            </g>
          );
        })}
        {/* 横軸のシーズン */}
        {seasons.map((season, i) => (
          <text key={season} x={xOf(i)} y={H - 8} className="cr-season" textAnchor="middle">
            {seasonLabel(season)}
          </text>
        ))}
        {/* 線：隣り合う両方に点があるところだけ */}
        {segments.map(([a, b]) => (
          <line
            key={`${a}-${b}`}
            className="cr-line"
            x1={xOf(a)}
            y1={yOf(points[a]!.y)}
            x2={xOf(b)}
            y2={yOf(points[b]!.y)}
          />
        ))}
        {/* 点 */}
        {points.map((p, i) =>
          p ? (
            <g
              key={p.season}
              className={p.partial ? "cr-point cr-point-partial" : "cr-point"}
              data-season={p.season}
              tabIndex={0}
              role="img"
              aria-label={p.label}
              onPointerEnter={(e) => {
                if (e.pointerType === "mouse") setHovered(i);
              }}
              onPointerLeave={(e) => {
                if (e.pointerType === "mouse") setHovered((v) => (v === i ? null : v));
              }}
              // 押したときにはフォーカスを移さない（フォーカスとタップの開け閉めが取り合わないように）
              onMouseDown={(e) => e.preventDefault()}
              onFocus={() => {
                // キーボードで別の点へ移ったら、固定していた吹き出しは外す
                setPinned(null);
                setFocused(i);
              }}
              onBlur={() => setFocused((v) => (v === i ? null : v))}
              onClick={() => setPinned((v) => (v === i ? null : i))}
            >
              {/* タップしやすいよう、見えない大きめの当たり判定 */}
              <circle className="cr-hit" cx={xOf(i)} cy={yOf(p.y)} r={14} />
              <circle className="cr-focus-ring" cx={xOf(i)} cy={yOf(p.y)} r={9} />
              <circle className="cr-dot" cx={xOf(i)} cy={yOf(p.y)} r={5} />
            </g>
          ) : null,
        )}
      </svg>
      {shown && tooltipStyle ? (
        <div className="cr-tooltip" aria-hidden="true" style={tooltipStyle}>
          {shown.label}
        </div>
      ) : null}
    </figure>
  );
}
