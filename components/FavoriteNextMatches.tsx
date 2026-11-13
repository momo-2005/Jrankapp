"use client";

import Link from "next/link";
import { useMemo } from "react";
import { clubMatchRows, formatKickoff, nextMatchRow } from "@/lib/clubDetail";
import { badgeSrc } from "@/lib/badge";
import { useFavorites } from "@/lib/favorites";
import type { SeasonData } from "@/lib/types";
import { ClubBadge } from "./ClubBadge";

/** 画面 1 の見出しの下に出す、お気に入りクラブの次の試合（spec 4 章「全画面共通：お気に入りクラブ」） */
export function FavoriteNextMatches({ data, basePath }: { data: SeasonData; basePath: string }) {
  const { favorites } = useFavorites();
  // お気に入りは登録順。このシーズン・カテゴリにいて、次の試合があるクラブだけ
  const lines = useMemo(
    () =>
      [...favorites].flatMap((clubId) => {
        const club = data.clubs.find((c) => c.clubId === clubId);
        if (!club) return [];
        const next = nextMatchRow(clubMatchRows(data, clubId), data.updatedAt);
        return next ? [{ club, next }] : [];
      }),
    [data, favorites],
  );

  if (lines.length === 0) return null;

  return (
    <ul className="favorite-next" aria-label="お気に入りクラブの次の試合">
      {lines.map(({ club, next }) => (
        <li key={club.clubId} data-club-id={club.clubId}>
          <span aria-hidden>★ </span>
          <ClubBadge src={badgeSrc(club, "small")} color={club.color} variant="small" />
          <Link href={`${basePath}/clubs/${club.clubId}`}>{club.name}</Link>の次の試合：第{next.match.round}節{" "}
          {formatKickoff(next.match.kickoff)} {next.isHome ? "H" : "A"}{" "}
          {next.opponent ? (
            <>
              <ClubBadge src={badgeSrc(next.opponent, "small")} color={next.opponent.color} variant="small" />
              <Link href={`${basePath}/clubs/${next.opponent.clubId}`}>{next.opponent.name}</Link>
            </>
          ) : (
            "—"
          )}
        </li>
      ))}
    </ul>
  );
}
