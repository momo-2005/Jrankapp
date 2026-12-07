// 最初に開くリーグ（spec 4 章「トップページ `/`」・「設定ページ `/settings`」。AC144・AC146）
import { SEASON } from "./config";
import { SCHEDULE_PATH } from "./home";
import { categoriesOf } from "./seasons";
import type { Category } from "./types";

/** 最初に開くリーグを覚える Cookie。サーバー（Proxy）が `/` の行き先を決めるときだけ読む */
export const HOME_LEAGUE_COOKIE = "jrank_home_league";

/** 覚えておく期間（秒）。1 年 */
export const HOME_LEAGUE_MAX_AGE = 31536000;

/** 何も選んでいないとき・知らない値のときのリーグ */
export const DEFAULT_HOME_LEAGUE: Category = "j1";

/** Cookie の値 → 最初に開くリーグ。現行シーズンに無いカテゴリ・知らない値なら J1 */
export function parseHomeLeague(value: string | undefined): Category {
  return categoriesOf(SEASON).find((c) => c === value) ?? DEFAULT_HOME_LEAGUE;
}

/**
 * `/` の行き先。`?date=` 付き（以前の日程・結果の URL）は `/schedule` へ恒久的に（308）、
 * それ以外は最初に開くリーグの推移グラフのページへ一時的に（307。人によって行き先が変わるため）
 */
export function homeRedirect(search: string, cookie: string | undefined): { location: string; status: 307 | 308 } {
  if (new URLSearchParams(search).has("date")) return { location: `${SCHEDULE_PATH}${search}`, status: 308 };
  return { location: `/${parseHomeLeague(cookie)}`, status: 307 };
}

/** ブラウザで Cookie に書く文字列（https では Secure を付ける） */
export function homeLeagueCookie(league: Category, secure: boolean): string {
  return `${HOME_LEAGUE_COOKIE}=${league}; Path=/; Max-Age=${HOME_LEAGUE_MAX_AGE}; SameSite=Lax${secure ? "; Secure" : ""}`;
}

/** ブラウザの Cookie の文字列（`a=1; b=2`）から、最初に開くリーグを読む */
export function readHomeLeague(cookies: string): Category {
  const entry = cookies
    .split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${HOME_LEAGUE_COOKIE}=`));
  return parseHomeLeague(entry?.slice(HOME_LEAGUE_COOKIE.length + 1));
}
