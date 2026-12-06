// SNS 用のプレビュー画像（spec 5.6）の中身を組み立てる。描画は app/og/route.tsx
import type { Metadata } from "next";
import { gapToLeader, pointTicks, roundAxisEnd, type ProgressMode } from "./chart";
import { assignDashes, itemKey, seriesLabel, standingAt, type CompareSeries } from "./compare";
import { loadCompare } from "./compareData";
import { CATEGORY_LABELS } from "./config";
import { getAnySeason, isCategory } from "./data";
import { seasonLabel } from "./seasons";
import { siteUrl } from "./site";
import { computeProgress } from "./standings";
import type { SeasonData } from "./types";
import { pastViewOf, pastViewOption } from "./pastView";
import { chartModeOf, parseViewState } from "./viewState";

export const OG_SIZE = { width: 1200, height: 630 } as const;
export const OG_FOOTER = "TableTrace｜データ提供：TheSportsDB";

export type OgLine = { color: string; dash: string; values: number[] };

/** 画像 1 枚分の中身 */
export type OgCard = {
  title: string;
  subtitle: string;
  legend: { color: string; dash: string; label: string }[];
  mode: ProgressMode;
  lines: OgLine[];
  /** 横軸の右端の節 */
  axisEnd: number;
  /** 縦軸の上端（勝ち点）または下端（順位） */
  yMax: number;
  /** 線の代わりに出す文 */
  empty?: string;
};

type Query = { get(name: string): string | null };

const MODE_LABELS: Record<ProgressMode, string> = { points: "勝ち点推移", rank: "順位推移", gap: "首位との差" };
const modeLabel = (mode: ProgressMode) => MODE_LABELS[mode];

function axisOf(lines: OgLine[], mode: ProgressMode, clubCount: number) {
  const axisEnd = roundAxisEnd(Math.max(0, ...lines.map((l) => l.values.length)));
  if (mode === "rank") return { axisEnd, yMax: Math.max(clubCount, 2) };
  // 勝ち点は最終節が最大。首位との差は途中の節が最大のこともあるので全節で見る
  const max = Math.max(0, ...lines.flatMap((l) => (mode === "points" ? [l.values.at(-1) ?? 0] : l.values)));
  return { axisEnd, yMax: pointTicks(max).at(-1)! };
}

function categoryCard(data: SeasonData, q: Query): OgCard {
  const clubIds = data.clubs.map((c) => c.clubId);
  // view・clubs の知らない値は画面 1 と同じく無視する
  const search = new URLSearchParams();
  for (const key of ["view", "clubs"]) if (q.get(key) !== null) search.set(key, q.get(key)!);
  const { mode: view, selected } = parseViewState(`?${search}`, clubIds);
  const mode = chartModeOf(view);
  const progress = computeProgress(data);
  const lines = data.clubs
    .filter((c) => selected.has(c.clubId))
    .map((club) => ({
      color: club.color,
      dash: "",
      values: progress.map((rows) => {
        const row = rows.find((r) => r.clubId === club.clubId)!;
        return mode === "points" ? row.points : mode === "gap" ? gapToLeader(rows, row) : row.rank;
      }),
    }));
  const head = `${CATEGORY_LABELS[data.category]} ${seasonLabel(data.season)}`;
  return {
    title: progress.length > 0 ? `${head} 第 ${progress.length} 節終了時点` : head,
    subtitle: `${modeLabel(mode)}・${lines.length} クラブ`,
    legend: [],
    mode,
    lines,
    ...axisOf(lines, mode, data.clubs.length),
    empty: progress.length === 0 ? "まだ試合結果がありません" : undefined,
  };
}

function clubCard(data: SeasonData, clubId: string): OgCard | null {
  const club = data.clubs.find((c) => c.clubId === clubId);
  if (!club) return null;
  const progress = computeProgress(data);
  const rows = progress.map((r) => r.find((x) => x.clubId === clubId)!);
  const last = rows.at(-1);
  const head = `${seasonLabel(data.season)} ${CATEGORY_LABELS[data.category]}`;
  const lines = [{ color: club.color, dash: "", values: rows.map((r) => r.points) }];
  return {
    title: club.name,
    subtitle: last
      ? `${head}・${last.rank}位・勝ち点 ${last.points}・${last.won}勝${last.drawn}分${last.lost}敗`
      : head,
    legend: [],
    mode: "points",
    lines,
    ...axisOf(lines, "points", data.clubs.length),
    empty: last ? undefined : "まだ試合結果がありません",
  };
}

function compareCard(q: Query): OgCard {
  const { items, mode, datasets } = loadCompare({ items: q.get("items") ?? undefined, view: q.get("view") ?? undefined });
  const resolved = items.map((item) => {
    const data = datasets[`${item.season}:${item.category}`];
    return { item, data, club: data.clubs.find((c) => c.clubId === item.clubId)! };
  });
  const dashes = assignDashes(resolved.map((r) => r.club.color));
  const series: CompareSeries[] = resolved.map(({ item, data, club }, i) => ({
    id: `s${i}`,
    item,
    club,
    progress: computeProgress(data),
    clubCount: data.clubs.length,
    dash: dashes[i],
  }));
  const lines = series.map((s) => ({
    color: s.club.color,
    dash: s.dash,
    values: s.progress.map((_, i) => {
      const row = standingAt(s, i + 1)!;
      return mode === "points" ? row.points : row.rank;
    }),
  }));
  return {
    title: "比較",
    subtitle: modeLabel(mode),
    legend: series.map((s) => ({ color: s.club.color, dash: s.dash, label: seriesLabel(s) })),
    mode,
    lines,
    ...axisOf(lines, mode, Math.max(1, ...series.map((s) => s.clubCount))),
    empty: series.length === 0 ? "比較するクラブを追加してください" : undefined,
  };
}

/** /og のクエリ → 画像の中身。page・season・category・clubId が無い・データに無いときは null（404） */
export function resolveOgCard(q: Query): OgCard | null {
  const page = q.get("page");
  if (page === "compare") return compareCard(q);
  if (page !== "category" && page !== "club") return null;
  const category = q.get("category") ?? "";
  if (!isCategory(category)) return null;
  const data = getAnySeason(q.get("season") ?? "", category);
  if (!data) return null;
  if (page === "category") return categoryCard(data, q);
  const clubId = q.get("clubId");
  return clubId ? clubCard(data, clubId) : null;
}

/** 画像に描く文字（フォントのサブセット取得に使う） */
export function ogText(card: OgCard): string {
  const text = [card.title, card.subtitle, OG_FOOTER, card.empty ?? "", ...card.legend.map((l) => l.label), "0123456789"].join("");
  return [...new Set(text)].join("");
}

// ---- ページの <head> 用 ----

type SearchParams = Record<string, string | string[] | undefined>;
const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

/** og:image・twitter:card を出すメタデータ。image は /og?... の相対パス */
export function ogMetadata(title: string, image: string, description: string): Metadata {
  const url = new URL(image, siteUrl()).toString();
  const images = [{ url, width: OG_SIZE.width, height: OG_SIZE.height }];
  // 説明文は <meta name="description">・og:description・twitter:description に同じ文を出す（AC120）
  return {
    title,
    description,
    openGraph: { title, description, images },
    twitter: { card: "summary_large_image", title, description, images: [url] },
  };
}

/** 画面 1 の画像の URL。今の view・clubs を入れる（知らない値は除く） */
export function categoryOgPath(data: SeasonData, searchParams: SearchParams): string {
  const clubIds = data.clubs.map((c) => c.clubId);
  const raw = new URLSearchParams();
  for (const key of ["view", "clubs"]) {
    const value = first(searchParams[key]);
    if (value !== undefined) raw.set(key, value);
  }
  // 「過去と比較」は、表示中のクラブの勝ち点推移の画像にする（ラインは入れない。spec 4 章 画面 1。AC148）
  // 過去シーズンの計算は重いので、view=past のときだけ行う
  const past = raw.get("view") === "past" ? pastViewOption(pastViewOf(data)) : null;
  const { mode: view, selected } = parseViewState(`?${raw}`, clubIds, past);
  const mode = chartModeOf(view);
  const q = new URLSearchParams({ page: "category", season: data.season, category: data.category });
  if (mode !== "points") q.set("view", mode);
  if (clubIds.some((id) => !selected.has(id))) q.set("clubs", clubIds.filter((id) => selected.has(id)).join(","));
  return `/og?${q}`;
}

export function clubOgPath(data: SeasonData, clubId: string): string {
  return `/og?${new URLSearchParams({ page: "club", season: data.season, category: data.category, clubId })}`;
}

/** 画面 4 の画像の URL。今の items・view を入れる（データの無い項目などは除く） */
export function compareOgPath(searchParams: SearchParams): string {
  const { items, mode } = loadCompare({ items: first(searchParams.items), view: first(searchParams.view) });
  const q = new URLSearchParams({ page: "compare" });
  if (items.length > 0) q.set("items", items.map(itemKey).join(","));
  if (mode === "rank") q.set("view", "rank");
  return `/og?${q}`;
}
