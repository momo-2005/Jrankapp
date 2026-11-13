"use client";

import Link from "next/link";
import { ReferenceArea, ReferenceLine, ResponsiveContainer, Scatter, ScatterChart, XAxis, YAxis } from "recharts";
import { attackDefense, axisTicks, twoDecimals, type AttackDefensePoint } from "@/lib/attackDefense";
import { clubColorVars } from "@/lib/color";
import { useFavorites } from "@/lib/favorites";
import type { SeasonData } from "@/lib/types";
import { IGNORE_TOUCH } from "@/lib/touch";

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

const MARGIN = { top: 16, right: 48, bottom: 24, left: 8 };

/** 攻撃と守備の散布図（spec 4 章「画面 1 の下：攻撃と守備の散布図」）。クラブ選択・スライダーには連動しない */
export function AttackDefenseChart({ data, basePath, height = 420 }: Props) {
  const { favorites } = useFavorites();
  const chart = attackDefense(data);
  if (!chart) return null;

  const average = twoDecimals(chart.average);

  const renderPoint = (props: unknown) => {
    const { cx, cy, payload } = props as { cx?: number; cy?: number; payload?: AttackDefensePoint };
    if (cx === undefined || cy === undefined || !payload) return <g />;
    const { club } = payload;
    const label = `${club.name} 平均得点 ${twoDecimals(payload.scored)} 平均失点 ${twoDecimals(payload.conceded)}`;
    return (
      <Link
        href={`${basePath}/clubs/${club.clubId}`}
        className={`scatter-point scatter-point-${club.clubId}`}
        aria-label={label}
        style={clubColorVars(club.color)}
      >
        <circle cx={cx} cy={cy} r={favorites.has(club.clubId) ? 8 : 6} fill={club.color} />
        <text x={cx + 10} y={cy} dominantBaseline="middle" fontSize={11} fontWeight={700} fill={club.color} aria-hidden>
          {club.shortName}
        </text>
      </Link>
    );
  };

  return (
    <section className="attack-defense" aria-labelledby="attack-defense-heading">
      <h2 id="attack-defense-heading">攻撃と守備</h2>
      <p className="attack-defense-note">
        右ほど得点が多く、上ほど失点が少ないクラブです（第{chart.round}節終了時点）
      </p>
      <figure className="attack-defense-chart" aria-label="攻撃と守備の散布図" {...IGNORE_TOUCH}>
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
            <Scatter data={chart.points} shape={renderPoint} isAnimationActive={false} />
          </ScatterChart>
        </ResponsiveContainer>
      </figure>
    </section>
  );
}
