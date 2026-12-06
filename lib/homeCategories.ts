// トップページの各カテゴリの順位（spec 4 章「トップページ `/`」の「各カテゴリの順位」。AC142）
import { SEASON } from "./config";
import { categoriesOf, clubPath, pagePath, seasonLabel } from "./seasons";
import { computeStandings, lastPlayedRound } from "./standings";
import type { Category, Club, SeasonData } from "./types";

export type HomeCategoryRow = { rank: number; club: Club; points: number; href: string };

export type HomeCategory = {
  category: Category;
  /** 小見出し「J1 2026–27」 */
  title: string;
  /** 消化済みの最大節（0 なら開幕前） */
  round: number;
  /** 1〜3 行目（開幕前は空） */
  rows: HomeCategoryRow[];
  chartHref: string;
  /** 順位表のページ（開幕前は無い） */
  standingsHref: string | null;
};

/** 現行シーズンにあるカテゴリごと（J1 → J2 → J3）のまとまり。ブラウザには上位 3 行だけを渡す */
export function homeCategories(seasonOf: (category: Category) => SeasonData): HomeCategory[] {
  return categoriesOf(SEASON).map((category) => {
    const data = seasonOf(category);
    const round = lastPlayedRound(data);
    const clubs = new Map(data.clubs.map((c) => [c.clubId, c]));
    const rows =
      round === 0
        ? []
        : computeStandings(data, round)
            .slice(0, 3)
            .flatMap((row) => {
              const club = clubs.get(row.clubId);
              return club ? [{ rank: row.rank, club, points: row.points, href: clubPath(SEASON, category, row.clubId) }] : [];
            });
    return {
      category,
      title: `${category.toUpperCase()} ${seasonLabel(SEASON)}`,
      round,
      rows,
      chartHref: pagePath("category", SEASON, category),
      standingsHref: round === 0 ? null : pagePath("standings", SEASON, category),
    };
  });
}
