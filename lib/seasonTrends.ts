// 過去の順位表（spec 4 章 画面 3「過去の順位表」。旧名「年ごとの特徴」）。全シーズン・全カテゴリからそのクラブのシーズンを集める
import { SEASONS } from "./seasons";
import { computeStandings, lastPlayedRound } from "./standings";
import type { Category, SeasonData } from "./types";

export type SeasonTrend = {
  season: string;
  category: Category;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  goalDiff: number;
  points: number;
  /** 1 試合平均の得点・失点（グラフ用）。played が 0 なら null（点を打たない） */
  scored: number | null;
  conceded: number | null;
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
      const all = computeStandings(data, round).find((r) => r.clubId === clubId)!;
      return {
        season: data.season,
        category: data.category,
        played: all.played,
        won: all.won,
        drawn: all.drawn,
        lost: all.lost,
        goalDiff: all.goalDiff,
        points: all.points,
        scored: perGame(all.goalsFor, all.played),
        conceded: perGame(all.goalsAgainst, all.played),
        rank: all.played === 0 ? null : all.rank,
        round,
        settled: data.matches.every((m) => m.status === "finished"),
      };
    });
}
