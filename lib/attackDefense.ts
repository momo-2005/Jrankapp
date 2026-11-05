// 攻撃と守備の散布図（spec 4 章「画面 1 の下：攻撃と守備の散布図」）
import { computeStandings, lastPlayedRound } from "./standings";
import type { Club, SeasonData } from "./types";

export type AttackDefensePoint = {
  club: Club;
  /** 1 試合平均得点・失点 */
  scored: number;
  conceded: number;
};

export type AttackDefense = {
  /** 消化済みの最大節 */
  round: number;
  points: AttackDefensePoint[];
  /** リーグ平均（得点の合計 ÷ 試合数の合計。失点側も同じ値） */
  average: number;
  /** 軸の端：最大値以上で最小の 0.5 の倍数（最低 0.5） */
  xMax: number;
  yMax: number;
};

const STEP = 0.5;
export const axisEnd = (max: number) => Math.max(STEP, Math.ceil(max / STEP) * STEP);
export const axisTicks = (end: number) => Array.from({ length: Math.round(end / STEP) + 1 }, (_, i) => i * STEP);

/** 消化済みの試合が無ければ null（欄ごと出さない） */
export function attackDefense(data: SeasonData): AttackDefense | null {
  const round = lastPlayedRound(data);
  if (round === 0) return null;
  const clubsById = new Map(data.clubs.map((c) => [c.clubId, c]));
  const rows = computeStandings(data, round).filter((r) => r.played > 0 && clubsById.has(r.clubId));
  const points = rows.map((r) => ({
    club: clubsById.get(r.clubId)!,
    scored: r.goalsFor / r.played,
    conceded: r.goalsAgainst / r.played,
  }));
  const played = rows.reduce((sum, r) => sum + r.played, 0);
  const goals = rows.reduce((sum, r) => sum + r.goalsFor, 0);
  return {
    round,
    points,
    average: goals / played,
    xMax: axisEnd(Math.max(...points.map((p) => p.scored))),
    yMax: axisEnd(Math.max(...points.map((p) => p.conceded))),
  };
}

/** 小数 2 桁（読み上げ名・平均線のラベル） */
export const twoDecimals = (value: number) => (Math.round(value * 100) / 100).toFixed(2);
