import Link from "next/link";
import { CATEGORY_LABELS } from "@/lib/config";
import { clubPath, seasonLabel } from "@/lib/seasons";
import { similarPastKey, similarPastStats, SIMILAR_POINTS_RANGE, type SimilarPastView } from "@/lib/similarPast";
import type { Category } from "@/lib/types";

type Props = {
  similar: SimilarPastView;
  category: Category;
  clubCount: number;
};

/** 過去の似た勝ち点のクラブ（spec 4 章 画面 3）。「昇格」「降格」などの言葉は出さない */
export function SimilarPastClubs({ similar, category, clubCount }: Props) {
  const { round, points, seasons, clubs, names } = similar;
  const from = Math.max(0, points - SIMILAR_POINTS_RANGE);
  const to = points + SIMILAR_POINTS_RANGE;
  const stats = similarPastStats(clubs);

  return (
    <section className="club-matches similar-past" aria-labelledby="similar-past-heading">
      <h2 id="similar-past-heading">
        第{round}節で勝ち点 {from}〜{to} だった過去のクラブ
      </h2>
      {seasons.length === 0 ? (
        <p className="similar-past-summary">比べられる過去のシーズンがありません</p>
      ) : stats === null ? (
        <p className="similar-past-summary">近い勝ち点だった過去のクラブはいません</p>
      ) : (
        <>
          <p className="similar-past-summary">
            {stats.count}クラブ　最終順位 平均 {stats.average.toFixed(1)}位・最高 {stats.best}位・最低 {stats.worst}位
          </p>
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th scope="col">シーズン</th>
                  <th scope="col">クラブ</th>
                  <th scope="col" className="num">第{round}節の勝ち点</th>
                  <th scope="col" className="num">最終順位</th>
                </tr>
              </thead>
              <tbody>
                {clubs.map((c) => (
                  <tr key={similarPastKey(c.season, c.clubId)}>
                    <td>{seasonLabel(c.season)}</td>
                    <td className="club-name">
                      <Link href={clubPath(c.season, category, c.clubId)}>
                        {names[similarPastKey(c.season, c.clubId)] ?? c.clubId}
                      </Link>
                    </td>
                    <td className="num">{c.pointsAtRound}</td>
                    <td className="num">{c.finalRank}位</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
      {seasons.length > 0 ? (
        <p className="summary-note">
          {CATEGORY_LABELS[category]}・{clubCount}クラブだった {seasons.map(seasonLabel).join("・")} と比べています
        </p>
      ) : null}
    </section>
  );
}
