"use client";

import Link from "next/link";
import type { AttackTrail } from "@/lib/attackTrail";
import { CATEGORY_LABELS } from "@/lib/config";
import type { SeasonTrend } from "@/lib/seasonTrends";
import { clubPath, seasonLabel } from "@/lib/seasons";
import type { CategoryRankSeries } from "@/lib/categoryHistory";
import { AttackDefenseTrail } from "./AttackDefenseTrail";
import { CategoryRankChart } from "./CategoryRankChart";

type Props = {
  clubId: string;
  /** いま見ているシーズン */
  season: string;
  trends: readonly SeasonTrend[];
  /** 所属カテゴリと順位の推移（lib/categoryHistory の categoryRankSeries。サーバー側で計算）。省略時は出さない */
  categoryRanks?: CategoryRankSeries;
  /** 攻撃と守備の推移（lib/attackTrail。サーバー側で計算）。null・省略時は出さない */
  trail?: AttackTrail | null;
  /** 自クラブのクラブカラー（攻撃と守備の推移の、いま見ているシーズンの点） */
  color?: string;
};

const goalDiffLabel = (d: number) => (d > 0 ? `+${d}` : String(d));

/** 順位のセル：四角に「{順位}位」、途中のシーズンは後ろに小さく「（第{L}節時点）」 */
function RankCell({ t }: { t: SeasonTrend }) {
  if (t.rank === null) return <>—</>;
  return (
    <>
      <span className="past-rank">{t.rank}位</span>
      {t.settled ? null : <span className="past-rank-note">（第{t.round}節時点）</span>}
    </>
  );
}

/** 過去の順位表（spec 4 章 画面 3「過去の順位表」。旧名「年ごとの特徴」）。表と、その下に 2 枚のグラフ */
export function SeasonTrends({ clubId, season, trends, categoryRanks, trail, color = "var(--ink)" }: Props) {
  if (trends.length === 0) return null;
  const showCategoryRanks = categoryRanks !== undefined && categoryRanks.points.some((p) => p !== null);

  return (
    <section className="club-matches season-trends" aria-labelledby="season-trends-heading" data-tab-group="data">
      <h2 id="season-trends-heading">過去の順位表</h2>
      <div className="table-scroll">
        <table>
          <thead>
            <tr>
              <th scope="col">シーズン</th>
              <th scope="col">カテゴリ</th>
              <th scope="col">順位</th>
              <th scope="col" className="num">試合</th>
              <th scope="col" className="num">勝</th>
              <th scope="col" className="num">分</th>
              <th scope="col" className="num">負</th>
              <th scope="col" className="num">得失点差</th>
              <th scope="col" className="num">勝ち点</th>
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
                  <td>
                    <span className={`category-tag category-tag-${t.category}`}>{CATEGORY_LABELS[t.category]}</span>
                  </td>
                  <td>
                    <RankCell t={t} />
                  </td>
                  <td className="num">{t.played}</td>
                  <td className="num">{t.won}</td>
                  <td className="num">{t.drawn}</td>
                  <td className="num">{t.lost}</td>
                  <td className="num">{goalDiffLabel(t.goalDiff)}</td>
                  <td className="num strong">{t.points}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {showCategoryRanks || trail ? (
        <div className="season-trends-charts">
          {showCategoryRanks && categoryRanks ? (
            <div>
              <h3 className="category-rank-heading">所属カテゴリと順位</h3>
              <CategoryRankChart series={categoryRanks} />
            </div>
          ) : null}
          {trail ? <AttackDefenseTrail trail={trail} color={color} /> : null}
        </div>
      ) : null}
    </section>
  );
}
