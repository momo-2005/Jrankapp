import { PAST_SEASONS } from "./config";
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
