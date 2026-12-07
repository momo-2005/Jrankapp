// フッターのサイトマップ（spec 4 章「全画面共通：フッター」。AC141）
import { SEASON } from "./config";
import { CUPS } from "./cups";
import { getPastSeason, getSeason } from "./data";
import { availablePages } from "./sections";
import { categoriesOf, pagePath, SEASONS, seasonLabel } from "./seasons";
import { CATEGORIES, CUP_IDS } from "./types";

export type FooterLink = { label: string; href: string };
export type FooterGroup = { title: string; links: FooterLink[] };

/** サイトマップの 4 つのまとまり（この順に並べる） */
export function footerGroups(): FooterGroup[] {
  const current = CATEGORIES.flatMap((category) => {
    const name = category.toUpperCase();
    const hasStandings = availablePages(getSeason(category)).includes("standings");
    return [
      { label: `${name} 勝ち点・順位推移`, href: pagePath("category", SEASON, category) },
      ...(hasStandings ? [{ label: `${name} 順位表`, href: pagePath("standings", SEASON, category) }] : []),
      { label: `${name} 対戦表`, href: pagePath("results", SEASON, category) },
    ];
  });

  // SEASONS は新しい順で、先頭が現行シーズン
  const past = SEASONS.slice(1).flatMap((season) => {
    // そのシーズンの、最初にデータのあるカテゴリ（J1 → J2 → J3）
    const category = categoriesOf(season).find((c) => getPastSeason(season, c) !== undefined);
    return category === undefined ? [] : [{ label: seasonLabel(season), href: pagePath("category", season, category) }];
  });

  return [
    { title: `${seasonLabel(SEASON)} シーズン`, links: current },
    { title: "カップ戦", links: CUP_IDS.map((cupId) => ({ label: CUPS[cupId].label, href: `/cups/${cupId}` })) },
    { title: "過去のシーズン", links: past },
    {
      title: "ほかのページ",
      links: [
        { label: "日程・結果", href: "/schedule" },
        { label: "データを比較", href: "/compare" },
        { label: "設定", href: "/settings" },
      ],
    },
  ];
}
