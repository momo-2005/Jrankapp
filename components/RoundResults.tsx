"use client";

import { formatKickoff } from "@/lib/clubDetail";
import { useFavorites } from "@/lib/favorites";
import { roundMatches, scoreLabel } from "@/lib/nextRound";
import type { SeasonData, StandingRow } from "@/lib/types";
import { MatchSide } from "./MatchSide";

type Props = {
  data: SeasonData;
  /** 画面 1 の URL。詳細ページへのリンクの土台 */
  basePath: string;
  /** 表示中の節 */
  round: number;
  /** 前後の節へのボタンで呼ぶ */
  onRoundChange: (round: number) => void;
  /** 最終節（「次の節」を押せる上限） */
  finalRound: number;
  /** 消化済みの最大節の終了時点の全体の順位表（scheduled の行に添える）。消化済みの試合が無ければ空 */
  latest: readonly StandingRow[];
};

/**
 * 節ごとの試合（spec 4 章「画面 1：節ごとの試合」）。以前の「試合結果」と「次節」を 1 つにまとめたもの。
 * 終わった試合はスコア、これからの試合は「vs」と今の順位・勝ち点を出す
 */
export function RoundResults({ data, basePath, round, onRoundChange, finalRound, latest }: Props) {
  const { favorites } = useFavorites();
  const matches = roundMatches(data, round);
  const clubsById = new Map(data.clubs.map((c) => [c.clubId, c]));
  const standings = new Map(latest.map((r) => [r.clubId, r]));

  const side = (clubId: string, which: "home" | "away", withStanding: boolean) => {
    const standing = withStanding ? standings.get(clubId) : undefined;
    return (
      <MatchSide
        clubId={clubId}
        club={clubsById.get(clubId)}
        side={which}
        basePath={basePath}
        favorite={favorites.has(clubId)}
        shortName={clubsById.get(clubId)?.shortName ?? clubId}
        note={standing ? `${standing.rank}位・${standing.points}点` : undefined}
      />
    );
  };

  return (
    <section className="next-round round-results" aria-labelledby="round-results-heading">
      <div className="section-heading">
        <h2 id="round-results-heading">第{round}節の試合</h2>
        <div className="round-step">
          <button
            type="button"
            className="action-button"
            onClick={() => onRoundChange(round - 1)}
            disabled={round <= 1}
            aria-label="前の節の試合"
          >
            ‹ 前の節
          </button>
          <button
            type="button"
            className="action-button"
            onClick={() => onRoundChange(round + 1)}
            disabled={round >= finalRound}
            aria-label="次の節の試合"
          >
            次の節 ›
          </button>
        </div>
      </div>
      {matches.length === 0 ? (
        <p className="empty">この節の試合はありません</p>
      ) : (
        <ul className="next-round-list">
          {matches.map((match) => {
            const scheduled = match.status === "scheduled";
            return (
              <li key={match.matchId} data-match-id={match.matchId} data-status={match.status}>
                <span className="next-round-time">{formatKickoff(match.kickoff)}</span>
                {side(match.homeClubId, "home", scheduled)}
                <span className={match.status === "finished" ? "round-score" : "round-score pending"}>
                  {scoreLabel(match)}
                </span>
                {side(match.awayClubId, "away", scheduled)}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
