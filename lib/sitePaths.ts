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

/**
 * サイトの URL の一覧（spec 5.13。sitemap.xml の中身）。
 * 各ページの generateStaticParams と同じ材料から作るので、ページと食い違わない。
 * リダイレクトするだけの URL（/cups など）と /settings は入れない
 */
export function listSitePaths(): string[] {
  const paths = ["/schedule", "/compare", "/privacy"];

  for (const category of CATEGORIES) {
    paths.push(...categoryPagePaths(getSeason(category)));
    for (const club of getSeason(category).clubs) paths.push(`/${category}/clubs/${club.clubId}`);
  }

  for (const [season, categories] of Object.entries(PAST_SEASONS)) {
    for (const category of categories) {
      const data = getPastSeason(season, category);
      if (!data) continue;
      const base = `/seasons/${season}/${category}`;
      paths.push(...categoryPagePaths(data));
      for (const club of data.clubs) paths.push(`${base}/clubs/${club.clubId}`);
    }
  }

  for (const cupId of CUP_IDS) {
    paths.push(`/cups/${cupId}`);
    for (const season of CUPS[cupId].pastSeasons) {
      if (getCupData(cupId, season)) paths.push(`/cups/${cupId}/seasons/${season}`);
    }
  }

  return paths;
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
