"use client";

import Link from "next/link";
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { axisEnd, axisTicks, twoDecimals } from "@/lib/attackDefense";
import { CATEGORY_LABELS } from "@/lib/config";
import type { SeasonTrend } from "@/lib/seasonTrends";
import { clubPath, seasonLabel } from "@/lib/seasons";
import { IGNORE_TOUCH } from "@/lib/touch";
import type { CategoryRankSeries } from "@/lib/categoryHistory";
import { CategoryRankChart } from "./CategoryRankChart";

type Props = {
  clubId: string;
  /** いま見ているシーズン */
  season: string;
  trends: readonly SeasonTrend[];
  /** 所属カテゴリと順位の推移（lib/categoryHistory の categoryRankSeries。サーバー側で計算）。省略時は出さない */
  categoryRanks?: CategoryRankSeries;
};

const value = (v: number | null) => (v === null ? "—" : twoDecimals(v));

function rankLabel(t: SeasonTrend): string {
  if (t.rank === null) return "—";
  return t.settled ? `${t.rank}位` : `${t.rank}位（第${t.round}節時点）`;
}

/** 年ごとの特徴（spec 4 章 画面 3）。表と、平均得点・平均失点の折れ線 */
export function SeasonTrends({ clubId, season, trends, categoryRanks }: Props) {
  if (trends.length === 0) return null;
  // 試合数 0 のシーズンは点を打たない。点が 2 つ未満ならグラフは出さない
  const points = trends
    .filter((t) => t.played > 0)
    .map((t) => ({ label: seasonLabel(t.season), scored: t.scored!, conceded: t.conceded! }));
  const yEnd = axisEnd(Math.max(0, ...points.flatMap((p) => [p.scored, p.conceded])));

  return (
    <section className="club-matches season-trends" aria-labelledby="season-trends-heading">
      <h2 id="season-trends-heading">年ごとの特徴</h2>
      {categoryRanks && categoryRanks.points.some((p) => p !== null) ? (
        <>
          <h3 className="category-rank-heading">所属カテゴリと順位</h3>
          <CategoryRankChart series={categoryRanks} />
        </>
      ) : null}
      {points.length >= 2 ? (
        <figure className="season-trends-chart" aria-label="年ごとの平均得点・平均失点" {...IGNORE_TOUCH}>
          <ResponsiveContainer width="100%" height={240} initialDimension={{ width: 720, height: 240 }}>
            <LineChart data={points} margin={{ top: 8, right: 24, bottom: 8, left: 0 }}>
              <CartesianGrid stroke="var(--grid)" vertical={false} />
              <XAxis dataKey="label" stroke="var(--axis)" tick={{ fill: "var(--ink-muted)", fontSize: 12 }} />
              <YAxis
                domain={[0, yEnd]}
                ticks={axisTicks(yEnd)}
                width={40}
                stroke="var(--axis)"
                tick={{ fill: "var(--ink-muted)", fontSize: 12 }}
              />
              <Tooltip formatter={(v) => twoDecimals(Number(v))} />
              <Line
                className="trend-line trend-line-scored"
                dataKey="scored"
                name="平均得点"
                stroke="var(--win)"
                strokeWidth={2}
                isAnimationActive={false}
              />
              <Line
                className="trend-line trend-line-conceded"
                dataKey="conceded"
                name="平均失点"
                stroke="var(--loss)"
                strokeWidth={2}
                isAnimationActive={false}
              />
            </LineChart>
          </ResponsiveContainer>
          {/* 凡例はグラフの外に HTML で置く（比較ページの線見本と同じ作り） */}
          <ul className="trend-legend">
            <li>
              <span className="trend-sample trend-sample-scored" aria-hidden />
              平均得点
            </li>
            <li>
              <span className="trend-sample trend-sample-conceded" aria-hidden />
              平均失点
            </li>
          </ul>
        </figure>
      ) : null}
      <div className="table-scroll">
        <table>
          <thead>
            <tr>
              <th scope="col">シーズン</th>
              <th scope="col">カテゴリ</th>
              <th scope="col" className="num">試合数</th>
              <th scope="col" className="num">平均得点</th>
              <th scope="col" className="num">平均失点</th>
              <th scope="col" className="num">ホーム平均勝ち点</th>
              <th scope="col" className="num">アウェイ平均勝ち点</th>
              <th scope="col" className="num">順位</th>
            </tr>
          </thead>
          <tbody>
            {trends.map((t) => {
              const current = t.season === season;
              return (
                <tr
                  key={t.season}
                  data-season={t.season}
                  className={current ? "strong" : undefined}
                  aria-current={current ? "true" : undefined}
                >
                  <td>
                    {current ? (
                      seasonLabel(t.season)
                    ) : (
                      <Link href={clubPath(t.season, t.category, clubId)}>{seasonLabel(t.season)}</Link>
                    )}
                  </td>
                  <td>{CATEGORY_LABELS[t.category]}</td>
                  <td className="num">{t.played}</td>
                  <td className="num">{value(t.scored)}</td>
                  <td className="num">{value(t.conceded)}</td>
                  <td className="num">{value(t.homePoints)}</td>
                  <td className="num">{value(t.awayPoints)}</td>
                  <td className="num">{rankLabel(t)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
