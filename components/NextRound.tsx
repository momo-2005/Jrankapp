"use client";

import { formatKickoff } from "@/lib/clubDetail";
import { useFavorites } from "@/lib/favorites";
import { nextRound } from "@/lib/nextRound";
import type { SeasonData, StandingRow } from "@/lib/types";
import { MatchSide } from "./MatchSide";

type Props = {
  data: SeasonData;
  /** 画面 1 の URL。詳細ページへのリンクの土台 */
  basePath: string;
  /** 消化済みの最大節の終了時点の全体の順位表。消化済みの試合が無ければ空 */
  latest: StandingRow[];
};

/** 次節の対戦カード（spec 4 章「画面 2 の下：次節の対戦カード」） */
export function NextRound({ data, basePath, latest }: Props) {
  const { favorites } = useFavorites();
  const next = nextRound(data);
  if (!next) return null;

  const clubsById = new Map(data.clubs.map((c) => [c.clubId, c]));
  const standings = new Map(latest.map((r) => [r.clubId, r]));

  const side = (clubId: string, which: "home" | "away") => {
    const standing = standings.get(clubId);
    return (
      <MatchSide
        clubId={clubId}
        club={clubsById.get(clubId)}
        side={which}
        basePath={basePath}
        favorite={favorites.has(clubId)}
        note={standing ? `${standing.rank}位・${standing.points}点` : undefined}
      />
    );
  };

  return (
    <section className="next-round" aria-labelledby="next-round-heading">
      <h2 id="next-round-heading">次節 第{next.round}節</h2>
      <ul className="next-round-list">
        {next.matches.map((match) => (
          <li key={match.matchId} data-match-id={match.matchId}>
            <span className="next-round-time">{formatKickoff(match.kickoff)}</span>
            {side(match.homeClubId, "home")}
            <span className="next-round-vs">vs</span>
            {side(match.awayClubId, "away")}
          </li>
        ))}
      </ul>
    </section>
  );
}
