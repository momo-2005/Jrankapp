"use client";

import { formatKickoff } from "@/lib/clubDetail";
import { cupScore, type CupTeamView } from "@/lib/cupView";
import { useFavorites } from "@/lib/favorites";
import type { CupMatch } from "@/lib/types";
import { MatchSide } from "./MatchSide";

export type CupRoundRows = {
  round: number;
  label: string;
  matches: (CupMatch & { home: CupTeamView; away: CupTeamView })[];
}[];

function Side({ team, side, favorite }: { team: CupTeamView; side: "home" | "away"; favorite: boolean }) {
  return (
    <MatchSide clubId={team.club?.clubId ?? team.teamId} club={team.club} side={side} href={team.href} name={team.name} favorite={favorite} />
  );
}

/**
 * 画面 6 のラウンドのまとまり（spec 4 章 画面 6）。
 * お気に入りはブラウザでしか分からないので、ここで欄の背景を決める
 */
export function CupRoundList({ rounds }: { rounds: CupRoundRows }) {
  const { favorites } = useFavorites();
  const isFavorite = (team: CupTeamView) => team.club !== undefined && favorites.has(team.club.clubId);

  if (rounds.length === 0) return <p className="empty">まだ試合がありません</p>;
  return (
    <>
      {rounds.map(({ round, label, matches }) => (
        <section key={round} className="cup-round next-round" aria-labelledby={`cup-round-${round}`} data-round={round}>
          <h2 id={`cup-round-${round}`}>{label}</h2>
          <ul className="next-round-list">
            {matches.map((match) => {
              const score = cupScore(match);
              return (
                <li key={match.matchId} data-match-id={match.matchId} data-status={match.status}>
                  <span className="next-round-time">{formatKickoff(match.kickoff)}</span>
                  <Side team={match.home} side="home" favorite={isFavorite(match.home)} />
                  <span className={match.status === "finished" ? "round-score" : "round-score pending"}>
                    {score.text}
                    {score.tag ? <span className="cup-score-tag">{score.tag}</span> : null}
                  </span>
                  <Side team={match.away} side="away" favorite={isFavorite(match.away)} />
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </>
  );
}
