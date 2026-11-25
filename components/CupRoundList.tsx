"use client";

import { useRef, useState } from "react";
import { formatKickoff } from "@/lib/clubDetail";
import { cupScore, initialCupRoundIndex, type CupTeamView } from "@/lib/cupView";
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
 * 画面 6 のラウンドの切り替えと、表示中のラウンドの試合（spec 4 章 画面 6。AC114）。
 * 見た目はホームページの日付の切り替えと同じ。表示中のラウンドは URL に持たない。
 * お気に入りはブラウザでしか分からないので、ここで欄の背景を決める
 */
export function CupRoundList({ rounds }: { rounds: CupRoundRows }) {
  const { favorites } = useFavorites();
  const [index, setIndex] = useState(() => initialCupRoundIndex(rounds));
  const headingRef = useRef<HTMLHeadingElement>(null);
  const isFavorite = (team: CupTeamView) => team.club !== undefined && favorites.has(team.club.clubId);

  if (rounds.length === 0) return <p className="empty">まだ試合がありません</p>;
  const i = Math.min(index, rounds.length - 1);
  const current = rounds[i];
  const prev = i > 0 ? rounds[i - 1] : undefined;
  const next = i < rounds.length - 1 ? rounds[i + 1] : undefined;

  // 端に着くと押したボタンが消えるので、フォーカスをラウンドの名前へ移す（キーボード・読み上げで迷わないように）
  const go = (to: number) => {
    setIndex(to);
    if (to === 0 || to === rounds.length - 1) headingRef.current?.focus();
  };

  return (
    <section className="cup-round next-round" aria-labelledby="cup-round-heading" data-round={current.round}>
      <nav className="home-date-nav cup-round-nav" aria-label="ラウンドの切り替え">
        {/* 端では出さないが、真ん中の位置を動かさないよう場所は空けておく */}
        {prev ? (
          <button type="button" className="home-date-step" aria-label={`前のラウンド ${prev.label}`} onClick={() => go(i - 1)}>
            <span className="home-date-arrow" aria-hidden>
              ‹
            </span>{" "}
            <span>{prev.label}</span>
          </button>
        ) : (
          <span />
        )}
        <h2 id="cup-round-heading" className="home-date-current" ref={headingRef} tabIndex={-1}>
          {current.label}
        </h2>
        {next ? (
          <button type="button" className="home-date-step" aria-label={`次のラウンド ${next.label}`} onClick={() => go(i + 1)}>
            <span>{next.label}</span>{" "}
            <span className="home-date-arrow" aria-hidden>
              ›
            </span>
          </button>
        ) : (
          <span />
        )}
      </nav>
      <ul className="next-round-list">
        {current.matches.map((match) => {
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
  );
}
