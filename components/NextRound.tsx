"use client";

import Link from "next/link";
import { formatKickoff } from "@/lib/clubDetail";
import { clubColorVars } from "@/lib/color";
import { useFavorites } from "@/lib/favorites";
import { nextRound } from "@/lib/nextRound";
import type { SeasonData, StandingRow } from "@/lib/types";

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

  const side = (clubId: string) => {
    const club = clubsById.get(clubId);
    const standing = standings.get(clubId);
    const favorite = favorites.has(clubId);
    return (
      <span
        className={favorite ? "next-round-club favorite-club" : "next-round-club"}
        data-club-id={clubId}
        style={favorite && club ? clubColorVars(club.color) : undefined}
      >
        <Link href={`${basePath}/clubs/${clubId}`}>{club?.name ?? clubId}</Link>
        {favorite ? <span className="visually-hidden">（お気に入り）</span> : null}
        {standing ? (
          <span className="next-round-standing">
            {standing.rank}位・{standing.points}点
          </span>
        ) : null}
      </span>
    );
  };

  return (
    <section className="next-round" aria-labelledby="next-round-heading">
      <h2 id="next-round-heading">次節 第{next.round}節</h2>
      <ul className="next-round-list">
        {next.matches.map((match) => (
          <li key={match.matchId} data-match-id={match.matchId}>
            <span className="next-round-time">{formatKickoff(match.kickoff)}</span>
            {side(match.homeClubId)}
            <span className="next-round-vs">vs</span>
            {side(match.awayClubId)}
          </li>
        ))}
      </ul>
    </section>
  );
}
