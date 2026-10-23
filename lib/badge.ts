// クラブのエンブレム（spec 4 章 画面 3・6 章 Club.badgeUrl）
import type { Club } from "./types";

/** エンブレム画像として使ってよい URL の先頭（TheSportsDB の画像サーバー） */
export const BADGE_ORIGIN = "https://r2.thesportsdb.com/";

/** 詳細ページでの表示サイズ（px） */
export const BADGE_SIZE = 48;

export function isBadgeUrl(value: unknown): value is string {
  return typeof value === "string" && value.startsWith(BADGE_ORIGIN) && value.length > BADGE_ORIGIN.length;
}

/** 読み込む画像の URL（250px の縮小版）。使えるエンブレムが無ければ null */
export function badgeSrc(club: Pick<Club, "badgeUrl">): string | null {
  return isBadgeUrl(club.badgeUrl) ? `${club.badgeUrl}/small` : null;
}
