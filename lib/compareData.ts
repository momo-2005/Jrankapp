// 比較ページ（spec 4 章 画面 4）のサーバー側のデータ集め
import type { ChartMode } from "./chart";
import { datasetKey, parseItems, serializeCompareState, type CatalogEntry, type CompareItem } from "./compare";
import { SEASON } from "./config";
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
import type { Category, SeasonData } from "./types";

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
  const lineRefs = parseLines(first(query.lines), (ref) => lineOf(ref) !== null);
  const rankLines = lineRefs.map((ref) => lineOf(ref)!);
  return { items, mode: first(query.view) === "rank" ? "rank" : "points", datasets, lineRefs, rankLines };
}

/** はじめての人向けの案内の例 1 つ（spec 4 章 画面 4） */
export type CompareExample = { label: string; href: string };

const PAST_EXAMPLE_SEASON = "2025";

/**
 * 比較ページを項目なしで開いたときの例。首位・優勝は消化済みの最大節の終了時点の 1 位。
 * データの無い例と、今季の消化済みの試合が無いカテゴリの首位を使う例は外す
 */
export function buildExamples(): CompareExample[] {
  /** そのシーズン・カテゴリの 1 位。消化済みの試合が無ければ undefined */
  const leader = (season: string, category: Category) => {
    const data = getAnySeason(season, category);
    if (!data) return undefined;
    const round = lastPlayedRound(data);
    if (round === 0) return undefined;
    const top = computeStandings(data, round)[0];
    return data.clubs.find((c) => c.clubId === top?.clubId);
  };
  const clubOf = (season: string, category: Category, clubId: string) =>
    getAnySeason(season, category)?.clubs.find((c) => c.clubId === clubId);
  const href = (items: CompareItem[], lines: RankLineRef[] = []) =>
    `/compare${serializeCompareState(items, "points", lines)}`;

  const examples: CompareExample[] = [];
  const kashimaNow = clubOf(SEASON, "j1", "kashima");
  if (kashimaNow && clubOf(PAST_EXAMPLE_SEASON, "j1", "kashima")) {
    examples.push({
      label: `${kashimaNow.name}の今季と ${PAST_EXAMPLE_SEASON} 年`,
      href: href([
        { season: SEASON, category: "j1", clubId: "kashima" },
        { season: PAST_EXAMPLE_SEASON, category: "j1", clubId: "kashima" },
      ]),
    });
  }
  const j2Top = leader(SEASON, "j2");
  if (j2Top) {
    examples.push({
      label: `今季 J2 首位の${j2Top.name}と J2 自動昇格ライン`,
      href: href([{ season: SEASON, category: "j2", clubId: j2Top.clubId }], [{ category: "j2", rank: 2 }]),
    });
  }
  const j1Top = leader(SEASON, "j1");
  const pastChampion = leader(PAST_EXAMPLE_SEASON, "j1");
  if (j1Top && pastChampion) {
    examples.push({
      label: `今季 J1 首位の${j1Top.name}と ${PAST_EXAMPLE_SEASON} 年 J1 優勝の${pastChampion.name}`,
      href: href([
        { season: SEASON, category: "j1", clubId: j1Top.clubId },
        { season: PAST_EXAMPLE_SEASON, category: "j1", clubId: pastChampion.clubId },
      ]),
    });
  }
  return examples;
}
