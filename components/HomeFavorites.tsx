"use client";

import Link from "next/link";
import { useMemo } from "react";
import { formatKickoff } from "@/lib/clubDetail";
import { CATEGORY_LABELS } from "@/lib/config";
import { useFavorites } from "@/lib/favorites";
import { favoriteSummaries, goalDiffLabel, type HomeClubSummary } from "@/lib/home";

/** ホームページのお気に入りクラブの欄（spec 4 章「トップページ `/`（ホームページ）」）。お気に入りはブラウザで読む */
export function HomeFavorites({ summaries }: { summaries: readonly HomeClubSummary[] }) {
  const { favorites } = useFavorites();
  const cards = useMemo(() => favoriteSummaries(favorites, summaries), [favorites, summaries]);

  return (
    <section className="home-section" aria-labelledby="home-favorites-heading">
      <h2 id="home-favorites-heading">お気に入りクラブ</h2>
      {cards.length === 0 ? (
        <p className="empty">クラブ詳細のクラブ名の右にある ☆ を押すと、ここに順位と次の試合が出ます。</p>
      ) : (
        <ul className="home-favorites">
          {cards.map((club) => {
            const basePath = `/${club.category}`;
            return (
              <li key={club.clubId} className="home-favorite-card" data-club-id={club.clubId}>
                <p className="home-favorite-name">
                  <Link href={`${basePath}/clubs/${club.clubId}`}>{club.name}</Link>
                  <span className="home-favorite-category">{CATEGORY_LABELS[club.category]}</span>
                </p>
                <p className="home-favorite-rank">
                  {club.rank}位・勝ち点{club.points}
                </p>
                <p className="home-favorite-record">
                  {club.played}試合 {club.won}勝{club.drawn}分{club.lost}敗 得失点差 {goalDiffLabel(club.goalDiff)}
                </p>
                <p className="home-favorite-next">
                  {club.next ? (
                    <>
                      次の試合：第{club.next.round}節 {formatKickoff(club.next.kickoff)} {club.next.isHome ? "H" : "A"}{" "}
                      {club.next.opponentName ? (
                        <Link href={`${basePath}/clubs/${club.next.opponentId}`}>{club.next.opponentName}</Link>
                      ) : (
                        "—"
                      )}
                    </>
                  ) : (
                    "次の試合：未定"
                  )}
                </p>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
