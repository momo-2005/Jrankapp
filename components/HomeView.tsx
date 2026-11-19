import Link from "next/link";
import { CATEGORY_LABELS } from "@/lib/config";
import { formatKickoffTime, formatTodayLabel, todayMatches, todayScoreLabel, type HomeClubSummary } from "@/lib/home";
import { CATEGORIES, type SeasonData } from "@/lib/types";
import { CompareSidebarLayout } from "./CompareSidebarLayout";
import { HomeFavorites } from "./HomeFavorites";
import { MatchSide } from "./MatchSide";

type Props = {
  /** ページを開いた時刻（「今日」を JST で決める） */
  now: Date;
  /** 現行シーズンの J1・J2・J3 */
  seasons: readonly SeasonData[];
  /** お気に入りのカードに使う、現行シーズンのクラブごとの要約 */
  summaries: readonly HomeClubSummary[];
};

/** ホームページ（spec 4 章「トップページ `/`（ホームページ）」） */
export function HomeView({ now, seasons, summaries }: Props) {
  const groups = todayMatches(seasons, now);
  const clubsByCategory = new Map(seasons.map((d) => [d.category, new Map(d.clubs.map((c) => [c.clubId, c]))]));

  return (
    <CompareSidebarLayout compareCurrent={false}>
      <div className="home">
        <h1>ホーム</h1>

        <section className="home-section next-round" aria-labelledby="home-today-heading">
          <h2 id="home-today-heading">今日の試合（{formatTodayLabel(now)}）</h2>
          {groups.length === 0 ? (
            <p className="empty">今日の試合はありません。</p>
          ) : (
            groups.map(({ category, matches }) => {
              const clubs = clubsByCategory.get(category);
              const basePath = `/${category}`;
              return (
                <div key={category} className="home-today-group">
                  <h3>{CATEGORY_LABELS[category]}</h3>
                  <ul className="next-round-list">
                    {matches.map((match) => (
                      <li key={match.matchId} data-match-id={match.matchId} data-status={match.status}>
                        <span className="next-round-time">{formatKickoffTime(match.kickoff)}</span>
                        <MatchSide
                          clubId={match.homeClubId}
                          club={clubs?.get(match.homeClubId)}
                          side="home"
                          basePath={basePath}
                        />
                        <span className={match.status === "finished" ? "round-score" : "round-score pending"}>
                          {todayScoreLabel(match)}
                        </span>
                        <MatchSide
                          clubId={match.awayClubId}
                          club={clubs?.get(match.awayClubId)}
                          side="away"
                          basePath={basePath}
                        />
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })
          )}
        </section>

        <HomeFavorites summaries={summaries} />

        <section className="home-section" aria-labelledby="home-categories-heading">
          <h2 id="home-categories-heading">順位推移を見る</h2>
          <ul className="home-categories">
            {CATEGORIES.map((category) => (
              <li key={category}>
                <Link href={`/${category}`} className="action-button">
                  {CATEGORY_LABELS[category]}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </CompareSidebarLayout>
  );
}
