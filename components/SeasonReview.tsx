import Link from "next/link";
import type { ReactNode } from "react";
import { streakLabel } from "@/lib/clubDetail";
import { seasonReview, type RankMove } from "@/lib/review";
import { clubPath, seasonLabel } from "@/lib/seasons";
import type { SeasonData } from "@/lib/types";

/** シーズンの振り返り（spec 4 章 画面 1）。過去シーズンだけに出す（呼び出し側で判定） */
export function SeasonReview({ data }: { data: SeasonData }) {
  const review = seasonReview(data);
  if (!review) return null;

  const nameOf = new Map(data.clubs.map((c) => [c.clubId, c.name]));
  const club = (clubId: string) => (
    <Link href={clubPath(data.season, data.category, clubId)}>{nameOf.get(clubId) ?? clubId}</Link>
  );
  const move = (m: RankMove | null) =>
    m ? (
      <>
        {club(m.clubId)} {m.from}位（第{m.fromRound}節）→ 最終 {m.final}位
      </>
    ) : (
      "—"
    );
  const m = review.biggestMargin;

  const items: [string, ReactNode | null][] = [
    ["首位の入れ替わり", `${review.leaderChanges}回`],
    ["最も長く首位", <>{club(review.longestLeader.clubId)} {review.longestLeader.rounds}節</>],
    ["最大の上昇", move(review.biggestRise)],
    ["最大の下降", move(review.biggestFall)],
    ["最長連勝", <>{club(review.longestWinStreak.clubId)} {streakLabel(review.longestWinStreak.streak)}</>],
    ["最長無敗", <>{club(review.longestUnbeaten.clubId)} {streakLabel(review.longestUnbeaten.streak)}</>],
    ["最多得点", <>{club(review.mostGoals.clubId)} {review.mostGoals.goals}得点</>],
    ["最少失点", <>{club(review.fewestConceded.clubId)} {review.fewestConceded.goals}失点</>],
    [
      "最大点差",
      m ? (
        <>
          第{m.round}節 {club(m.homeClubId)} {m.homeScore}–{m.awayScore} {club(m.awayClubId)}
        </>
      ) : null,
    ],
  ];

  return (
    <section className="season-review" aria-labelledby="season-review-heading">
      <h2 id="season-review-heading">{seasonLabel(data.season)} シーズンの振り返り</h2>
      <dl>
        {items.filter(([, value]) => value !== null).map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
