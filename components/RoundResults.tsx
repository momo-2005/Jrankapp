import { formatKickoff } from "@/lib/clubDetail";
import { roundMatches, scoreLabel } from "@/lib/nextRound";
import type { SeasonData } from "@/lib/types";
import { MatchSide } from "./MatchSide";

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
  const clubsById = new Map(data.clubs.map((c) => [c.clubId, c]));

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
              <MatchSide
                clubId={match.homeClubId}
                club={clubsById.get(match.homeClubId)}
                side="home"
                basePath={basePath}
              />
              <span className={match.status === "finished" ? "round-score" : "round-score pending"}>
                {scoreLabel(match)}
              </span>
              <MatchSide
                clubId={match.awayClubId}
                club={clubsById.get(match.awayClubId)}
                side="away"
                basePath={basePath}
              />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
