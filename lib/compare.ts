// 比較ページ（spec 4 章 画面 4）の状態・線の種類・グラフの行。React に依存しない
import type { ChartMode, ChartRow } from "./chart";
import { lineRefKey, type RankLineRef } from "./rankLines";
import { seasonLabel } from "./seasons";
import { CATEGORIES, type Category, type Club, type SeasonData, type StandingRow } from "./types";

export const MAX_COMPARE_ITEMS = 6;

export type CompareItem = { season: string; category: Category; clubId: string };

/** URL の `items` の 1 要素：`{season}:{category}:{clubId}` */
export const itemKey = (item: CompareItem) => `${item.season}:${item.category}:${item.clubId}`;

const ITEM_PATTERN = /^([0-9-]+):([a-z0-9]+):([a-z0-9-]+)$/;

/** `items` を読む。データの無い項目・重複は無視し、7 つめ以降も無視する */
export function parseItems(value: string | null, exists: (item: CompareItem) => boolean): CompareItem[] {
  const items: CompareItem[] = [];
  const seen = new Set<string>();
  for (const part of (value ?? "").split(",")) {
    const m = ITEM_PATTERN.exec(part);
    if (!m || !(CATEGORIES as readonly string[]).includes(m[2])) continue;
    const item: CompareItem = { season: m[1], category: m[2] as Category, clubId: m[3] };
    if (seen.has(itemKey(item)) || !exists(item)) continue;
    seen.add(itemKey(item));
    items.push(item);
    if (items.length === MAX_COMPARE_ITEMS) break;
  }
  return items;
}

/** 比較ページの URL（例 画面 1・3 からの入口） */
export const comparePath = (items: readonly CompareItem[]) => `/compare${serializeCompareState(items, "points")}`;

/** 状態 → クエリ（先頭の "?" つき。すべて省略時の値なら空文字） */
export function serializeCompareState(
  items: readonly CompareItem[],
  mode: ChartMode,
  lines: readonly RankLineRef[] = [],
): string {
  const parts: string[] = [];
  if (items.length > 0) parts.push(`items=${items.map(itemKey).join(",")}`);
  if (mode === "rank") parts.push("view=rank");
  if (lines.length > 0) parts.push(`lines=${lines.map(lineRefKey).join(",")}`);
  return parts.length > 0 ? `?${parts.join("&")}` : "";
}

/** 線の種類（stroke-dasharray）。① 実線 ② 破線 ③ 点線 ④ 一点鎖線 ⑤ 長い破線 ⑥ 二点鎖線 */
export const DASH_PATTERNS = ["", "8 4", "2 4", "10 4 2 4", "16 6", "10 4 2 4 2 4"] as const;

/** これ未満なら「色が近い」（OKLab のユークリッド距離） */
export const NEAR_COLOR_DISTANCE = 0.1;

const toLinear = (v: number) => {
  const c = v / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
};

/** #RRGGBB → OKLab [L, a, b] */
export function hexToOklab(hex: string): [number, number, number] {
  const [r, g, b] = [1, 3, 5].map((i) => toLinear(parseInt(hex.slice(i, i + 2), 16)));
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}

export function colorDistance(a: string, b: string): number {
  const [x, y] = [hexToOklab(a), hexToOklab(b)];
  return Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]);
}

/**
 * 項目ごとの線の種類。並び順に見て、前にある「色が近い項目」が使っていない種類のうち
 * 番号の最も小さいものを使う（spec 4 章 画面 4）
 */
export function assignDashes(colors: readonly string[]): string[] {
  const dashes: string[] = [];
  colors.forEach((color, i) => {
    const used = new Set(
      colors.slice(0, i).flatMap((other, j) => (colorDistance(color, other) < NEAR_COLOR_DISTANCE ? [dashes[j]] : [])),
    );
    dashes.push(DASH_PATTERNS.find((d) => !used.has(d)) ?? DASH_PATTERNS[0]);
  });
  return dashes;
}

/** 項目が使うシーズンのデータを引くキー */
export const datasetKey = (season: string, category: Category) => `${season}:${category}`;

/** クラブ候補：そのシーズン・カテゴリの消化済みの最大節の終了時点の順位順 */
export type CatalogEntry = {
  season: string;
  category: Category;
  clubs: { clubId: string; name: string; rank: number }[];
};

/** 比較の 1 項目を描くのに必要なもの */
export type CompareSeries = {
  /** Recharts の dataKey。`s0`〜`s5` */
  id: string;
  item: CompareItem;
  club: Club;
  /** computeProgress の結果。長さ＝その項目の消化済みの最大節 */
  progress: StandingRow[][];
  /** そのカテゴリのクラブ数（順位軸の下端の候補） */
  clubCount: number;
  dash: string;
};

/**
 * 項目 → グラフの線。データの無い項目（まだ描き直しの届いていない項目など）は飛ばす。
 * 線の種類は残った項目で決める（spec 4 章 画面 4）。比較ページと画面 1 の「過去と比較」で使う
 */
export function buildSeries(
  items: readonly CompareItem[],
  datasets: Readonly<Record<string, SeasonData>>,
  progressOf: (key: string) => StandingRow[][],
): CompareSeries[] {
  const resolved = items.flatMap((item) => {
    const data = datasets[datasetKey(item.season, item.category)];
    const club = data?.clubs.find((c) => c.clubId === item.clubId);
    return data && club ? [{ item, club, data }] : [];
  });
  const dashes = assignDashes(resolved.map((r) => r.club.color));
  return resolved.map(({ item, club, data }, i) => ({
    id: `s${i}`,
    item,
    club,
    progress: progressOf(datasetKey(item.season, item.category)),
    clubCount: data.clubs.length,
    dash: dashes[i],
  }));
}

/** 右端ラベル：「{略称} {シーズン表記}」 */
export const seriesLabel = (s: Pick<CompareSeries, "club" | "item">) => `${s.club.shortName} ${seasonLabel(s.item.season)}`;

/** 一覧・ツールチップ用：「{クラブ名} {シーズン表記}」 */
export const seriesName = (s: Pick<CompareSeries, "club" | "item">) => `${s.club.name} ${seasonLabel(s.item.season)}`;

/** その項目の第 round 節終了時点の行。消化済みの最大節より後なら null */
export function standingAt(series: CompareSeries, round: number): StandingRow | null {
  if (round < 1 || round > series.progress.length) return null;
  return series.progress[round - 1].find((r) => r.clubId === series.club.clubId) ?? null;
}

/** Recharts 用の行。第 1 節〜axisEnd。各項目は自分の消化済みの最大節まで値を持つ */
export function compareRows(series: readonly CompareSeries[], mode: ChartMode, axisEnd: number): ChartRow[] {
  return Array.from({ length: axisEnd }, (_, i) => {
    const row: ChartRow = { round: i + 1 };
    for (const s of series) {
      const standing = standingAt(s, i + 1);
      if (standing) row[s.id] = mode === "points" ? standing.points : standing.rank;
    }
    return row;
  });
}

/** 比較節の初期値：各項目の消化済みの最大節のうち最小のもの（同じ節数で比べる） */
export const initialCompareRound = (series: readonly CompareSeries[]) =>
  series.length === 0 ? 0 : Math.max(1, Math.min(...series.map((s) => s.progress.length)));
