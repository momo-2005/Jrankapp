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
  /** 渡すと見出しの横に前後の節へのボタンを出す（spec 4 章「画面 1：セクションタブ」）。節は順位表と共有 */
  onRoundChange?: (round: number) => void;
  /** 消化済みの最大節（「次の節」を押せる上限） */
  lastRound?: number;
};

/** 節の試合結果（spec 4 章「画面 2 の下：節の試合結果」） */
export function RoundResults({ data, basePath, round, onRoundChange, lastRound = round }: Props) {
  const matches = roundMatches(data, round);
  const clubsById = new Map(data.clubs.map((c) => [c.clubId, c]));

  return (
    <section className="next-round round-results" aria-labelledby="round-results-heading">
      <div className="section-heading">
        <h2 id="round-results-heading">第{round}節の試合結果</h2>
        {onRoundChange ? (
          <div className="round-step">
            <button
              type="button"
              className="action-button"
              onClick={() => onRoundChange(round - 1)}
              disabled={round <= 1}
              aria-label="前の節の試合結果"
            >
              ‹ 前の節
            </button>
            <button
              type="button"
              className="action-button"
              onClick={() => onRoundChange(round + 1)}
              disabled={round >= lastRound}
              aria-label="次の節の試合結果"
            >
              次の節 ›
            </button>
          </div>
        ) : null}
      </div>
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
