"use client";

import Link from "next/link";
import { useState } from "react";
import { CATEGORY_LABELS } from "@/lib/config";
import { clubPath, seasonLabel } from "@/lib/seasons";
import { similarPastKey, similarPastStats, SIMILAR_POINTS_RANGE, type SimilarPastView } from "@/lib/similarPast";
import type { Category } from "@/lib/types";

/** 初めに出す行の数（spec 4 章 画面 3「一覧の折りたたみ」） */
export const SIMILAR_VISIBLE_ROWS = 3;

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
  const [expanded, setExpanded] = useState(false);
  const hidden = clubs.length - SIMILAR_VISIBLE_ROWS;
  const shown = expanded || hidden <= 0 ? clubs : clubs.slice(0, SIMILAR_VISIBLE_ROWS);

  return (
    <section className="club-matches similar-past" aria-labelledby="similar-past-heading" data-tab-group="overview">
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
                {shown.map((c) => (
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
          {hidden > 0 ? (
            <button
              type="button"
              className="more-toggle"
              aria-expanded={expanded}
              onClick={() => setExpanded((v) => !v)}
            >
              {expanded ? "折りたたむ" : `さらに表示（残り ${hidden}クラブ）`}
            </button>
          ) : null}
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
