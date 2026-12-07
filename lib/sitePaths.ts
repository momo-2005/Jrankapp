import { PAST_SEASONS, SEASON } from "./config";
import { getCupData } from "./cupData";
import { CUPS } from "./cups";
import { getPastSeason, getSeason } from "./data";
import { availablePages } from "./sections";
import { pagePath } from "./seasons";
import { CATEGORIES, CUP_IDS, type SeasonData } from "./types";

/**
 * 1 つのシーズン・カテゴリのページ：推移グラフ・順位表・節ごとの試合・攻撃と守備（置く条件を満たすものだけ）・対戦表の順。
 * base を渡すと、`/{category}` の代わりにその前置きを付ける（現行シーズンを /seasons/ に入れた URL 用）
 */
function categoryPagePaths(data: SeasonData, base?: string): string[] {
  return availablePages(data).map((page) => {
    const path = pagePath(page, data.season, data.category);
    return base === undefined ? path : `${base}${path.slice(`/${data.category}`.length)}`;
  });
}

/** サイトマップの 1 行（spec 5.16） */
export type SitemapEntry = { path: string; lastModified?: string };

/** finished の試合の kickoff のうち最も遅いもの（文字列のまま）。無ければ undefined（spec 5.16） */
function lastFinishedKickoff(sources: readonly { matches: readonly { status: string; kickoff: string }[] }[]): string | undefined {
  let latest: string | undefined;
  for (const source of sources) {
    for (const m of source.matches) {
      if (m.status !== "finished") continue;
      if (latest === undefined || Date.parse(m.kickoff) > Date.parse(latest)) latest = m.kickoff;
    }
  }
  return latest;
}

const entry = (path: string, lastModified: string | undefined): SitemapEntry =>
  lastModified === undefined ? { path } : { path, lastModified };

/**
 * サイトマップのエントリ（spec 5.16。AC158）。パスの並びは spec 5.13 のとおりで、
 * lastModified はそのページの元のデータの finished の試合の最も遅い kickoff。
 * 各ページの generateStaticParams と同じ材料から作るので、ページと食い違わない
 */
export function listSitemapEntries(): SitemapEntry[] {
  const currentCups = CUP_IDS.flatMap((cupId) => getCupData(cupId, CUPS[cupId].currentSeason) ?? []);
  const entries: SitemapEntry[] = [
    entry("/schedule", lastFinishedKickoff([...CATEGORIES.map(getSeason), ...currentCups])),
    { path: "/compare" },
    { path: "/privacy" },
  ];

  const seasonEntries = (data: SeasonData, clubBase: string) => {
    const lastModified = lastFinishedKickoff([data]);
    for (const path of categoryPagePaths(data)) entries.push(entry(path, lastModified));
    for (const club of data.clubs) entries.push(entry(`${clubBase}/clubs/${club.clubId}`, lastModified));
  };

  for (const category of CATEGORIES) seasonEntries(getSeason(category), `/${category}`);

  for (const [season, categories] of Object.entries(PAST_SEASONS)) {
    for (const category of categories) {
      const data = getPastSeason(season, category);
      if (data) seasonEntries(data, `/seasons/${season}/${category}`);
    }
  }

  for (const cupId of CUP_IDS) {
    const current = getCupData(cupId, CUPS[cupId].currentSeason);
    entries.push(entry(`/cups/${cupId}`, current && lastFinishedKickoff([current])));
    for (const season of CUPS[cupId].pastSeasons) {
      const data = getCupData(cupId, season);
      if (data) entries.push(entry(`/cups/${cupId}/seasons/${season}`, lastFinishedKickoff([data])));
    }
  }

  return entries;
}

/**
 * サイトの URL の一覧（spec 5.13）。listSitemapEntries のパスだけを並べたもの。
 * リダイレクトするだけの URL（/cups など）と /settings は入れない
 */
export function listSitePaths(): string[] {
  return listSitemapEntries().map((e) => e.path);
}

/** 一覧には入れないが、ページがある（またはリダイレクトする）URL */
function extraKnownPaths(): string[] {
  // `/` は最初に開くリーグへリダイレクトするだけ（AC144）
  const extra = ["/", "/settings", "/cups"];
  // 現行シーズンを [season] に入れた URL は、現行シーズンの URL へリダイレクトする（spec 4 章「URL とシーズン」）
  for (const category of CATEGORIES) {
    const base = `/seasons/${SEASON}/${category}`;
    extra.push(...categoryPagePaths(getSeason(category), base));
    for (const club of getSeason(category).clubs) extra.push(`${base}/clubs/${club.clubId}`);
  }
  // 大会の現行シーズンを [season] に入れた URL も、/cups/{cupId} へリダイレクトする（画面 6）
  for (const cupId of CUP_IDS) extra.push(`/cups/${cupId}/seasons/${CUPS[cupId].currentSeason}`);
  return extra;
}

let knownPaths: Set<string> | undefined;

/**
 * 知っている URL か（spec 5.14）。Proxy が、ページの描画が始まる前に 404 を返すために使う。
 * パスはクエリを除いたもの。末尾の "/" は "/" 自身を除いて取り除いてから比べる
 */
export function isKnownPath(pathname: string): boolean {
  knownPaths ??= new Set([...listSitePaths(), ...extraKnownPaths()]);
  const path = pathname.length > 1 ? pathname.replace(/\/+$/, "") || "/" : pathname;
  return knownPaths.has(path);
}
