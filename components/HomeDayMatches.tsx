"use client";

import { useMemo } from "react";
import { CATEGORY_LABELS } from "@/lib/config";
import { useFavorites } from "@/lib/favorites";
import { dayScoreLabel, formatKickoffTime, groupDayMatches, type DayMatchRow } from "@/lib/home";
import { MatchSide } from "./MatchSide";

type Props = {
  /** 見出しの日付（`11/20(金)`） */
  dayLabel: string;
  /** 選んでいる日の試合（並べ替え済み） */
  rows: readonly DayMatchRow[];
};

function MatchRow({ row, withCategory }: { row: DayMatchRow; withCategory: boolean }) {
  const time = formatKickoffTime(row.kickoff);
  return (
    <li data-match-id={row.matchId} data-status={row.status}>
      <span className="next-round-time">{withCategory ? `${CATEGORY_LABELS[row.category]} ${time}` : time}</span>
      <MatchSide clubId={row.homeClubId} club={row.home} side="home" basePath={row.basePath} />
      <span className={row.status === "finished" ? "round-score" : "round-score pending"}>{dayScoreLabel(row)}</span>
      <MatchSide clubId={row.awayClubId} club={row.away} side="away" basePath={row.basePath} />
    </li>
  );
}

/**
 * ホームページの試合の一覧（spec 4 章「トップページ `/`（ホームページ）」）。
 * お気に入りはブラウザでしか分からないので、ここで一番上のまとまりに分ける
 */
export function HomeDayMatches({ dayLabel, rows }: Props) {
  const { favorites } = useFavorites();
  const groups = useMemo(() => groupDayMatches(rows, favorites), [rows, favorites]);

  return (
    <section className="home-section next-round" aria-labelledby="home-day-heading">
      <h2 id="home-day-heading">{dayLabel}の試合</h2>
      {rows.length === 0 ? (
        <p className="empty">この日の試合はありません。</p>
      ) : (
        <>
          {groups.favorites.length > 0 ? (
            <div className="home-day-group home-day-favorites">
              <h3>★ お気に入りクラブ</h3>
              <ul className="next-round-list">
                {groups.favorites.map((row) => (
                  <MatchRow key={row.matchId} row={row} withCategory />
                ))}
              </ul>
            </div>
          ) : null}
          {groups.categories.map(({ category, rows: inCategory }) => (
            <div key={category} className="home-day-group">
              <h3>{CATEGORY_LABELS[category]}</h3>
              <ul className="next-round-list">
                {inCategory.map((row) => (
                  <MatchRow key={row.matchId} row={row} withCategory={false} />
                ))}
              </ul>
            </div>
          ))}
        </>
      )}
    </section>
  );
}
