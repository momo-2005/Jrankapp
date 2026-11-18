// 過去の似た勝ち点のクラブ（spec 5.8 / 4 章 画面 3「過去の似た勝ち点のクラブ」）
import { SEASONS } from "./seasons";
import { computeStandings, lastPlayedRound } from "./standings";
import type { SeasonData } from "./types";

/** 勝ち点の幅（±） */
export const SIMILAR_POINTS_RANGE = 2;

export type SimilarPastClub = {
  season: string;
  clubId: string;
  /** 第 round 節終了時点の勝ち点 */
  pointsAtRound: number;
  /** そのシーズンの最終順位 */
  finalRank: number;
};

export type SimilarPast = {
  /** 見ているシーズンの消化済みの最大節 L */
  round: number;
  /** 第 L 節終了時点の自クラブの勝ち点 P */
  points: number;
  /** 対象のシーズン（古い順） */
  seasons: string[];
  /** 最終順位の昇順 → シーズンの古い順 → clubId の昇順 */
  clubs: SimilarPastClub[];
};

/** シーズンの古い順に並べるための値（SEASONS は新しい順） */
const seasonOrder = (season: string) => {
  const i = SEASONS.indexOf(season);
  return i === -1 ? Number.NEGATIVE_INFINITY : -i;
};
const bySeasonAsc = (a: string, b: string) => seasonOrder(a) - seasonOrder(b) || a.localeCompare(b);

/** 消化済みの試合が無ければ null（欄ごと出さない） */
export function findSimilarPastClubs(
  data: SeasonData,
  clubId: string,
  allSeasons: readonly SeasonData[],
): SimilarPast | null {
  const round = lastPlayedRound(data);
  if (round === 0) return null;
  const own = computeStandings(data, round).find((r) => r.clubId === clubId);
  if (!own) return null;
  const points = own.points;

  const targets = allSeasons
    .filter(
      (s) =>
        s.category === data.category &&
        s.season !== data.season &&
        s.clubs.length === data.clubs.length &&
        s.totalRounds >= round &&
        s.matches.every((m) => m.status === "finished"),
    )
    .sort((a, b) => bySeasonAsc(a.season, b.season));

  const clubs: SimilarPastClub[] = targets.flatMap((s) => {
    const finalRank = new Map(computeStandings(s, lastPlayedRound(s)).map((r) => [r.clubId, r.rank]));
    return computeStandings(s, round)
      .filter((r) => Math.abs(r.points - points) <= SIMILAR_POINTS_RANGE)
      .map((r) => ({ season: s.season, clubId: r.clubId, pointsAtRound: r.points, finalRank: finalRank.get(r.clubId)! }));
  });
  clubs.sort(
    (a, b) =>
      a.finalRank - b.finalRank ||
      bySeasonAsc(a.season, b.season) ||
      (a.clubId < b.clubId ? -1 : a.clubId > b.clubId ? 1 : 0),
  );
  return { round, points, seasons: targets.map((s) => s.season), clubs };
}

/** 最終順位の平均（小数 1 桁）・最高・最低。該当が無ければ null */
export function similarPastStats(clubs: readonly SimilarPastClub[]) {
  if (clubs.length === 0) return null;
  const ranks = clubs.map((c) => c.finalRank);
  const average = Math.round((ranks.reduce((a, b) => a + b, 0) / ranks.length) * 10) / 10;
  return { count: clubs.length, average, best: Math.min(...ranks), worst: Math.max(...ranks) };
}

/** 画面 3 に渡す形：計算結果に、一覧のクラブ名（`{season}:{clubId}` → 名前）を足したもの */
export type SimilarPastView = SimilarPast & { names: Record<string, string> };

export const similarPastKey = (season: string, clubId: string) => `${season}:${clubId}`;

/** サーバー側（ページを作るとき）で呼ぶ。消化済みの試合が無ければ null */
export function similarPastView(
  data: SeasonData,
  clubId: string,
  allSeasons: readonly SeasonData[],
): SimilarPastView | null {
  const result = findSimilarPastClubs(data, clubId, allSeasons);
  if (!result) return null;
  const names: Record<string, string> = {};
  for (const c of result.clubs) {
    const s = allSeasons.find((d) => d.season === c.season && d.category === data.category);
    names[similarPastKey(c.season, c.clubId)] = s?.clubs.find((k) => k.clubId === c.clubId)?.name ?? c.clubId;
  }
  return { ...result, names };
}
