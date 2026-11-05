// 年ごとの特徴（spec 4 章 画面 3「年ごとの特徴」）。全シーズン・全カテゴリからそのクラブのシーズンを集める
import { SEASONS } from "./seasons";
import { computeStandings, lastPlayedRound } from "./standings";
import type { Category, SeasonData } from "./types";

export type SeasonTrend = {
  season: string;
  category: Category;
  played: number;
  /** played が 0 なら null（「—」） */
  scored: number | null;
  conceded: number | null;
  homePoints: number | null;
  awayPoints: number | null;
  /** 消化済みの最大節の終了時点の順位。試合数 0 なら null */
  rank: number | null;
  /** 消化済みの最大節 */
  round: number;
  /** そのシーズンの全試合が finished か */
  settled: boolean;
};

const perGame = (value: number, played: number) => (played === 0 ? null : value / played);

/** シーズンの古い順（SEASONS は新しい順） */
const seasonOrder = (season: string) => {
  const i = SEASONS.indexOf(season);
  return i === -1 ? Number.NEGATIVE_INFINITY : -i;
};

export function clubSeasonTrends(seasons: readonly SeasonData[], clubId: string): SeasonTrend[] {
  return seasons
    .filter((data) => data.clubs.some((c) => c.clubId === clubId))
    .sort((a, b) => seasonOrder(a.season) - seasonOrder(b.season) || a.season.localeCompare(b.season))
    .map((data) => {
      const round = lastPlayedRound(data);
      const rowOf = (table: "all" | "home" | "away") =>
        computeStandings(data, round, table).find((r) => r.clubId === clubId)!;
      const all = rowOf("all");
      const home = rowOf("home");
      const away = rowOf("away");
      return {
        season: data.season,
        category: data.category,
        played: all.played,
        scored: perGame(all.goalsFor, all.played),
        conceded: perGame(all.goalsAgainst, all.played),
        homePoints: perGame(home.points, home.played),
        awayPoints: perGame(away.points, away.played),
        rank: all.played === 0 ? null : all.rank,
        round,
        settled: data.matches.every((m) => m.status === "finished"),
      };
    });
}
