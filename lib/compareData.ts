// 比較ページ（spec 4 章 画面 4）のサーバー側のデータ集め
import type { ChartMode } from "./chart";
import { datasetKey, parseItems, type CatalogEntry, type CompareItem } from "./compare";
import { getAnySeason, getPastSeason, getPastSeasonsOf, getSeason } from "./data";
import {
  computeRankLine,
  lineRefKey,
  parseLines,
  referenceSeasons,
  type RankLine,
  type RankLineRef,
} from "./rankLines";
import { categoriesOf, SEASONS } from "./seasons";
import { computeStandings, lastPlayedRound } from "./standings";
import type { SeasonData } from "./types";

let catalogCache: CatalogEntry[] | undefined;

/** データはデプロイの間は変わらないので、一度作ったら使い回す */
export function buildCatalog(): CatalogEntry[] {
  return (catalogCache ??= SEASONS.flatMap((season) =>
    categoriesOf(season).flatMap((category) => {
      const data = getAnySeason(season, category);
      if (!data) return [];
      const names = new Map(data.clubs.map((c) => [c.clubId, c.name]));
      const clubs = computeStandings(data, lastPlayedRound(data)).map((row) => ({
        clubId: row.clubId,
        name: names.get(row.clubId) ?? row.clubId,
        rank: row.rank,
      }));
      return [{ season, category, clubs }];
    }),
  ));
}

/**
 * クエリ → 項目・グラフの種類・順位ラインと、項目が使うシーズンのデータ（キーは datasetKey）。
 * 順位ラインは過去シーズンのデータをここで集計し、値だけをブラウザに渡す
 */
export function loadCompare(query: {
  items?: string | string[];
  view?: string | string[];
  lines?: string | string[];
}): {
  items: CompareItem[];
  mode: ChartMode;
  datasets: Record<string, SeasonData>;
  lineRefs: RankLineRef[];
  rankLines: RankLine[];
} {
  const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? null;
  const items = parseItems(first(query.items), (item) =>
    Boolean(getAnySeason(item.season, item.category)?.clubs.some((c) => c.clubId === item.clubId)),
  );
  const datasets: Record<string, SeasonData> = {};
  for (const item of items) {
    datasets[datasetKey(item.season, item.category)] ??= getAnySeason(item.season, item.category)!;
  }
  const { lineRefs, rankLines } = loadRankLines(first(query.lines));
  return { items, mode: first(query.view) === "rank" ? "rank" : "points", datasets, lineRefs, rankLines };
}

/**
 * URL の lines → 順位ラインの値（spec 4 章 画面 4。画面 1 の「過去と比較」でも使う。AC156）。
 * 過去シーズンのデータはここで集計し、値だけをブラウザに渡す
 */
export function loadRankLines(value: string | null): { lineRefs: RankLineRef[]; rankLines: RankLine[] } {
  // 参考シーズンが無いラインは無視し、3 本の数にも入れない（消せないまま枠を使わないように。spec 4 章 画面 4）
  const computed = new Map<string, RankLine | null>();
  const lineOf = (ref: RankLineRef) => {
    const key = lineRefKey(ref);
    if (!computed.has(key)) {
      const current = getSeason(ref.category);
      if (ref.season) {
        // 年ごとのライン：そのシーズン 1 つだけを参考にする。クラブ数が違っても使い、注意書きを付ける
        const past = getPastSeason(ref.season, ref.category);
        const note = past && past.clubs.length !== current.clubs.length
          ? { clubs: past.clubs.length, current: current.clubs.length }
          : null;
        computed.set(key, past ? computeRankLine(ref, [past], note) : null);
      } else {
        computed.set(key, computeRankLine(ref, referenceSeasons(current, getPastSeasonsOf(ref.category))));
      }
    }
    return computed.get(key)!;
  };
  const lineRefs = parseLines(value, (ref) => lineOf(ref) !== null);
  return { lineRefs, rankLines: lineRefs.map((ref) => lineOf(ref)!) };
}
