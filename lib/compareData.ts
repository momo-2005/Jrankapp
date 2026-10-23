// 比較ページ（spec 4 章 画面 4）のサーバー側のデータ集め
import type { ChartMode } from "./chart";
import { datasetKey, parseItems, type CatalogEntry, type CompareItem } from "./compare";
import { getAnySeason } from "./data";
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

/** クエリ → 項目・グラフの種類と、項目が使うシーズンのデータ（キーは datasetKey） */
export function loadCompare(query: { items?: string | string[]; view?: string | string[] }): {
  items: CompareItem[];
  mode: ChartMode;
  datasets: Record<string, SeasonData>;
} {
  const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? null;
  const items = parseItems(first(query.items), (item) =>
    Boolean(getAnySeason(item.season, item.category)?.clubs.some((c) => c.clubId === item.clubId)),
  );
  const datasets: Record<string, SeasonData> = {};
  for (const item of items) {
    datasets[datasetKey(item.season, item.category)] ??= getAnySeason(item.season, item.category)!;
  }
  return { items, mode: first(query.view) === "rank" ? "rank" : "points", datasets };
}
