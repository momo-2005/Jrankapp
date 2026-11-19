// クラブ検索（spec 4 章「全画面共通：クラブ検索」）。候補はブラウザの中で探す
import { CLUB_KANA } from "./clubKana";
import { CATEGORY_LABELS } from "./config";
import { clubPath, seasonLabel, SEASONS } from "./seasons";
import { CATEGORIES, type Category, type ClubEntry, type SeasonData } from "./types";

/** 検索の候補になるクラブ。サーバー側（ページを作るとき）で作ってブラウザへ渡す */
export type SearchClub = {
  clubId: string;
  name: string;
  shortName: string;
  color: string;
  badgeUrl?: string;
  /** 現行シーズンの所属。現行シーズンにいなければ undefined */
  category?: Category;
  /** 現行シーズンにいないクラブの、いた最後のシーズン・カテゴリ */
  last?: { season: string; category: Category };
};

export const MAX_RESULTS = 8;

/** NFKC → 英字は小文字 → カタカナはひらがな */
export function normalizeSearch(text: string): string {
  return text
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[ァ-ヶ]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0x60));
}

/** data/clubs.json と全シーズンのデータから、検索の候補を作る。どのシーズンにもいない（移り先の無い）クラブは入れない */
export function buildSearchCatalog(entries: readonly ClubEntry[], seasons: readonly SeasonData[]): SearchClub[] {
  const order = (season: string) => SEASONS.indexOf(season); // 小さいほど新しい
  const catalog = entries.map((e) => {
    const club: SearchClub = { clubId: e.clubId, name: e.name, shortName: e.shortName, color: e.color };
    if (e.badgeUrl) club.badgeUrl = e.badgeUrl;
    if (e.category) {
      club.category = e.category;
      return club;
    }
    const latest = seasons
      .filter((s) => s.clubs.some((c) => c.clubId === e.clubId))
      .sort((a, b) => order(a.season) - order(b.season))[0];
    if (latest) club.last = { season: latest.season, category: latest.category };
    return club;
  });
  return catalog.filter((c) => searchHref(c) !== null);
}

/** 移り先：現行シーズンにいれば現行の画面 3、いなければいた最後のシーズンの画面 3 */
export function searchHref(club: SearchClub): string | null {
  if (club.category) return `/${club.category}/clubs/${club.clubId}`;
  if (club.last) return clubPath(club.last.season, club.last.category, club.clubId);
  return null;
}

/** 候補の行の小さな所属「J1」「2023 J3」 */
export function searchAffiliation(club: SearchClub): string {
  if (club.category) return CATEGORY_LABELS[club.category];
  if (club.last) return `${seasonLabel(club.last.season)} ${CATEGORY_LABELS[club.last.category]}`;
  return "";
}

const compareName = (a: SearchClub, b: SearchClub) => a.name.localeCompare(b.name, "ja");

/** 部分一致で探し、「入力で始まる」ものを先に、最大 8 件を返す。入力が空なら空 */
export function searchClubs(catalog: readonly SearchClub[], input: string): SearchClub[] {
  const query = normalizeSearch(input.trim());
  if (query === "") return [];
  const keys = (c: SearchClub) =>
    [c.name, c.shortName, CLUB_KANA[c.clubId]].filter((k): k is string => k !== undefined).map(normalizeSearch);
  const hits = catalog
    .map((club) => ({ club, k: keys(club) }))
    .filter(({ k }) => k.some((key) => key.includes(query)))
    .map(({ club, k }) => ({ club, prefix: k.some((key) => key.startsWith(query)) }));
  const rank = (c: SearchClub) => (c.category ? CATEGORIES.indexOf(c.category) : CATEGORIES.length);
  hits.sort(
    (a, b) =>
      Number(b.prefix) - Number(a.prefix) || rank(a.club) - rank(b.club) || compareName(a.club, b.club),
  );
  return hits.slice(0, MAX_RESULTS).map((h) => h.club);
}
