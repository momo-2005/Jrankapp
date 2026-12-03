import { PAST_SEASONS, SEASON } from "./config";
import { getCupData } from "./cupData";
import { CUPS } from "./cups";
import { getPastSeason, getSeason } from "./data";
import { CATEGORIES, CUP_IDS } from "./types";

/**
 * サイトの URL の一覧（spec 5.13。sitemap.xml の中身）。
 * 各ページの generateStaticParams と同じ材料から作るので、ページと食い違わない。
 * リダイレクトするだけの URL（/cups など）と /settings は入れない
 */
export function listSitePaths(): string[] {
  const paths = ["/", "/compare", "/privacy"];

  for (const category of CATEGORIES) {
    paths.push(`/${category}`, `/${category}/results`);
    for (const club of getSeason(category).clubs) paths.push(`/${category}/clubs/${club.clubId}`);
  }

  for (const [season, categories] of Object.entries(PAST_SEASONS)) {
    for (const category of categories) {
      const data = getPastSeason(season, category);
      if (!data) continue;
      const base = `/seasons/${season}/${category}`;
      paths.push(base, `${base}/results`);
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
  const extra = ["/settings", "/cups"];
  // 現行シーズンを [season] に入れた URL は、現行シーズンの URL へリダイレクトする（spec 4 章「URL とシーズン」）
  for (const category of CATEGORIES) {
    const base = `/seasons/${SEASON}/${category}`;
    extra.push(base, `${base}/results`);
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
