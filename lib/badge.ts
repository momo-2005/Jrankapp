// クラブのエンブレム（spec 4 章 画面 2・画面 3・6 章 Club.badgeUrl）
import type { Club } from "./types";

/** エンブレム画像として使ってよい URL の先頭（TheSportsDB の画像サーバー） */
export const BADGE_ORIGIN = "https://r2.thesportsdb.com/";

/** 表示サイズ（px）。large は詳細ページの見出し、small は順位表 */
export const BADGE_SIZES = { large: 48, small: 20 } as const;
export type BadgeVariant = keyof typeof BADGE_SIZES;

/** 詳細ページでの表示サイズ（px） */
export const BADGE_SIZE = BADGE_SIZES.large;

/** 読み込む縮小版。表示サイズより大きく、なるべく軽いもの（tiny＝100px） */
const BADGE_FILES: Record<BadgeVariant, string> = { large: "small", small: "tiny" };

export function isBadgeUrl(value: unknown): value is string {
  return typeof value === "string" && value.startsWith(BADGE_ORIGIN) && value.length > BADGE_ORIGIN.length;
}

/** 読み込む画像の URL（large は /small、small は /tiny の縮小版）。使えるエンブレムが無ければ null */
export function badgeSrc(club: Pick<Club, "badgeUrl">, variant: BadgeVariant = "large"): string | null {
  return isBadgeUrl(club.badgeUrl) ? `${club.badgeUrl}/${BADGE_FILES[variant]}` : null;
}
