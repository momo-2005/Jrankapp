// 比較ページ（spec 4 章 画面 4）のサーバー側のデータ集め
import type { ChartMode } from "./chart";
import { datasetKey, parseItems, type CatalogEntry, type CompareItem } from "./compare";
import { getAnySeason, getPastSeasonsOf, getSeason } from "./data";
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
  // 参考シーズンが無いラインは無視し、3 本の数にも入れない（消せないまま枠を使わないように。spec 4 章 画面 4）
  const computed = new Map<string, RankLine | null>();
  const lineOf = (ref: RankLineRef) => {
    const key = lineRefKey(ref);
    if (!computed.has(key)) {
      const references = referenceSeasons(getSeason(ref.category), getPastSeasonsOf(ref.category));
      computed.set(key, computeRankLine(ref, references));
    }
    return computed.get(key)!;
  };
  const lineRefs = parseLines(first(query.lines), (ref) => lineOf(ref) !== null);
  const rankLines = lineRefs.map((ref) => lineOf(ref)!);
  return { items, mode: first(query.view) === "rank" ? "rank" : "points", datasets, lineRefs, rankLines };
}
