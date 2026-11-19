// 攻撃と守備の推移（spec 4 章 画面 3「過去の順位表」の「攻撃と守備の推移」）。サーバー側（ページを作るとき）で計算する
import { axisEnd } from "./attackDefense";
import type { SeasonTrend } from "./seasonTrends";
import type { Category } from "./types";

export type TrailPoint = {
  season: string;
  category: Category;
  /** 1 試合平均の得点・失点 */
  scored: number;
  conceded: number;
  /** そのシーズンの全試合が finished か（途中なら中を塗らない丸） */
  settled: boolean;
  /** ツールチップ用：L の終了時点の順位・消化済みの最大節 L・試合数・勝分負・勝ち点（過去の順位表の行と同じ） */
  rank: number;
  round: number;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  points: number;
  /** いま見ているシーズンか */
  current: boolean;
  /** 古いほど薄くする不透明度（古い順に i 番目＝0.35 ＋ 0.65 × i ÷ (n − 1)）。点（見ているシーズン以外）と、この点に向かう線に使う */
  fade: number;
};

export type AttackTrail = {
  /** 自クラブの点。シーズンの古い順 */
  points: TrailPoint[];
  /** 軸の始まりと端：始まり＝自クラブの点の最小値以下で最大の 0.5 の倍数（端より 0.5 以上小さい）、端＝最大値以上で最小の 0.5 の倍数（最低 0.5） */
  xMin: number;
  xMax: number;
  yMin: number;
  yMax: number;
};

const STEP = 0.5;
/** 始まり：最小値以下で最大の 0.5 の倍数。端と同じになるときは 0.5 下げる（0 未満にはしない） */
export const axisStart = (min: number, end: number) => Math.max(0, Math.min(Math.floor(min / STEP) * STEP, end - STEP));

/** 自クラブの点が 2 つ未満なら null（グラフを出さない） */
export function attackTrail(trends: readonly SeasonTrend[], season: string): AttackTrail | null {
  const points = trends.flatMap((t) =>
    t.played > 0 && t.scored !== null && t.conceded !== null && t.rank !== null
      ? [
          {
            season: t.season,
            category: t.category,
            scored: t.scored,
            conceded: t.conceded,
            settled: t.settled,
            rank: t.rank,
            round: t.round,
            played: t.played,
            won: t.won,
            drawn: t.drawn,
            lost: t.lost,
            points: t.points,
            current: t.season === season,
            fade: 1,
          },
        ]
      : [],
  );
  if (points.length < 2) return null;
  points.forEach((point, i) => {
    point.fade = 0.35 + (0.65 * i) / (points.length - 1);
  });
  const xMax = axisEnd(Math.max(...points.map((p) => p.scored)));
  const yMax = axisEnd(Math.max(...points.map((p) => p.conceded)));
  return {
    points,
    xMin: axisStart(Math.min(...points.map((p) => p.scored)), xMax),
    xMax,
    yMin: axisStart(Math.min(...points.map((p) => p.conceded)), yMax),
    yMax,
  };
}
