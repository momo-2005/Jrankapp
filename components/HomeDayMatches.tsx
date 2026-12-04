"use client";

import { useMemo } from "react";
import { CATEGORY_LABELS } from "@/lib/config";
import { CUPS } from "@/lib/cups";
import type { CupTeamView } from "@/lib/cupView";
import { useFavorites } from "@/lib/favorites";
import {
  dayScoreLabel,
  formatKickoffTime,
  groupDayMatches,
  isCupRow,
  type DayCupRow,
  type DayMatchRow,
  type DayRow,
} from "@/lib/home";
import { MatchSide } from "./MatchSide";

type Props = {
  /** 見出しの日付（`11/20(金)`） */
  dayLabel: string;
  /** 選んでいる日の試合（並べ替え済み） */
  rows: readonly DayMatchRow[];
  /** 選んでいる日のカップ戦の試合（J クラブが出るもの。並べ替え済み。AC130） */
  cupRows?: readonly DayCupRow[];
};

function MatchRow({ row, withCategory }: { row: DayMatchRow; withCategory: boolean }) {
  const time = formatKickoffTime(row.kickoff);
  return (
    <li data-match-id={row.matchId} data-status={row.status}>
      <span className="next-round-time">{withCategory ? `${CATEGORY_LABELS[row.category]} ${time}` : time}</span>
      <MatchSide clubId={row.homeClubId} club={row.home} side="home" basePath={row.basePath} />
      <span className={row.status === "finished" ? "round-score" : "round-score pending"}>{dayScoreLabel(row)}</span>
      <MatchSide clubId={row.awayClubId} club={row.away} side="away" basePath={row.basePath} />
    </li>
  );
}

function CupSide({ team, side }: { team: CupTeamView; side: "home" | "away" }) {
  return <MatchSide clubId={team.club?.clubId ?? team.teamId} club={team.club} side={side} href={team.href} name={team.name} />;
}

/** カップ戦の行（spec 4 章 ホームページ「カップ戦の試合」。スコア・名前は「カップ戦の共通の決まり」） */
function CupRow({ row, withCup }: { row: DayCupRow; withCup: boolean }) {
  const time = formatKickoffTime(row.kickoff);
  return (
    <li data-match-id={row.matchId} data-status={row.status}>
      <span className="next-round-time">{withCup ? `${CUPS[row.cup].label} ${time}` : time}</span>
      <CupSide team={row.home} side="home" />
      <span className={row.status === "finished" ? "round-score" : "round-score pending"}>
        {row.scoreText}
        {row.tag ? <span className="cup-score-tag">{row.tag}</span> : null}
      </span>
      <CupSide team={row.away} side="away" />
    </li>
  );
}

function AnyRow({ row }: { row: DayRow }) {
  return isCupRow(row) ? <CupRow row={row} withCup /> : <MatchRow row={row} withCategory />;
}

/** cupRows を省略したときの空の一覧（描画のたびに新しい配列を作らない） */
const NO_CUP_ROWS: readonly DayCupRow[] = [];

/**
 * ホームページの試合の一覧（spec 4 章「トップページ `/`（ホームページ）」）。
 * お気に入りはブラウザでしか分からないので、ここで一番上のまとまりに分ける
 */
export function HomeDayMatches({ dayLabel, rows, cupRows = NO_CUP_ROWS }: Props) {
  const { favorites } = useFavorites();
  const groups = useMemo(() => groupDayMatches(rows, favorites, cupRows), [rows, favorites, cupRows]);

  return (
    <section className="home-section next-round" aria-labelledby="home-day-heading">
      <h2 id="home-day-heading">{dayLabel}の試合</h2>
      {rows.length === 0 && cupRows.length === 0 ? (
        <p className="empty">この日の試合はありません。</p>
      ) : (
        <>
          {groups.favorites.length > 0 ? (
            <div className="home-day-group home-day-favorites">
              <h3>★ お気に入りクラブ</h3>
              <ul className="next-round-list">
                {groups.favorites.map((row) => (
                  <AnyRow key={`${isCupRow(row) ? "cup" : "league"}:${row.matchId}`} row={row} />
                ))}
              </ul>
            </div>
          ) : null}
          {groups.categories.map(({ category, rows: inCategory }) => (
            <div key={category} className="home-day-group">
              <h3>{CATEGORY_LABELS[category]}</h3>
              <ul className="next-round-list">
                {inCategory.map((row) => (
                  <MatchRow key={row.matchId} row={row} withCategory={false} />
                ))}
              </ul>
            </div>
          ))}
          {groups.cups.map(({ cup, round, label, rows: inGroup }) => (
            <div key={`${cup}:${round}`} className="home-day-group">
              <h3>{label}</h3>
              <ul className="next-round-list">
                {inGroup.map((row) => (
                  <CupRow key={row.matchId} row={row} withCup={false} />
                ))}
              </ul>
            </div>
          ))}
        </>
      )}
    </section>
  );
}
