// 所属カテゴリと順位の推移（spec 4 章 画面 3「所属カテゴリと順位の推移グラフ」）
import { CATEGORY_LABELS } from "./config";
import type { SeasonTrend } from "./seasonTrends";
import { seasonLabel, SEASONS } from "./seasons";
import type { Category } from "./types";

/** 帯の段の数（サイトにあるシーズンでの最大のクラブ数）と、帯の始まり（上から） */
export const BAND_ROWS: Record<Category, number> = { j1: 20, j2: 22, j3: 20 };
// 帯の始まりは上の帯の段数から求める（J1＝0・J2＝20・J3＝42）
export const BAND_START: Record<Category, number> = { j1: 0, j2: BAND_ROWS.j1, j3: BAND_ROWS.j1 + BAND_ROWS.j2 };
export const TOTAL_ROWS = BAND_START.j3 + BAND_ROWS.j3;

export type CategoryRankPoint = {
  season: string;
  category: Category;
  rank: number;
  /** 縦の位置：帯の始まり＋順位（小さいほど上） */
  y: number;
  /** 全試合が finished でないシーズン（途中経過） */
  partial: boolean;
  /** 吹き出し・読み上げの文「2024 J2 3位」「2026–27 J1 5位（第14節時点）」 */
  label: string;
};

export type CategoryRankSeries = {
  /** 横軸：サイトにある全シーズン（古い順） */
  seasons: string[];
  /** seasons と同じ並び。いなかった・試合数 0 のシーズンは null */
  points: (CategoryRankPoint | null)[];
  /** 線で結ぶ区間（seasons の添字の組。隣り合う両方に点があるときだけ） */
  segments: [number, number][];
};

/** 過去の順位表の行から作る。サイトの全シーズンは SEASONS（新しい順）を古い順にしたもの */
export function categoryRankSeries(
  trends: readonly SeasonTrend[],
  allSeasons: readonly string[] = [...SEASONS].reverse(),
): CategoryRankSeries {
  const bySeason = new Map(trends.map((t) => [t.season, t]));
  const points = allSeasons.map((season): CategoryRankPoint | null => {
    const t = bySeason.get(season);
    if (!t || t.played === 0 || t.rank === null) return null;
    const head = `${seasonLabel(season)} ${CATEGORY_LABELS[t.category]} ${t.rank}位`;
    return {
      season,
      category: t.category,
      rank: t.rank,
      y: BAND_START[t.category] + t.rank,
      partial: !t.settled,
      label: t.settled ? head : `${head}（第${t.round}節時点）`,
    };
  });
  const segments: [number, number][] = [];
  for (let i = 0; i + 1 < points.length; i++) {
    if (points[i] && points[i + 1]) segments.push([i, i + 1]);
  }
  return { seasons: [...allSeasons], points, segments };
}
