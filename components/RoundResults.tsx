import Link from "next/link";
import { formatKickoff } from "@/lib/clubDetail";
import { roundMatches, scoreLabel } from "@/lib/nextRound";
import type { SeasonData } from "@/lib/types";

type Props = {
  data: SeasonData;
  /** 画面 1 の URL。詳細ページへのリンクの土台 */
  basePath: string;
  /** スライダーで選んでいる節 */
  round: number;
};

/** 節の試合結果（spec 4 章「画面 2 の下：節の試合結果」） */
export function RoundResults({ data, basePath, round }: Props) {
  const matches = roundMatches(data, round);
  const nameOf = new Map(data.clubs.map((c) => [c.clubId, c.name]));
  const club = (clubId: string) => (
    <span className="next-round-club" data-club-id={clubId}>
      <Link href={`${basePath}/clubs/${clubId}`}>{nameOf.get(clubId) ?? clubId}</Link>
    </span>
  );

  return (
    <section className="next-round round-results" aria-labelledby="round-results-heading">
      <h2 id="round-results-heading">第{round}節の試合結果</h2>
      {matches.length === 0 ? (
        <p className="empty">この節の試合はありません</p>
      ) : (
        <ul className="next-round-list">
          {matches.map((match) => (
            <li key={match.matchId} data-match-id={match.matchId} data-status={match.status}>
              <span className="next-round-time">{formatKickoff(match.kickoff)}</span>
              {club(match.homeClubId)}
              <span className={match.status === "finished" ? "round-score" : "round-score pending"}>
                {scoreLabel(match)}
              </span>
              {club(match.awayClubId)}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
