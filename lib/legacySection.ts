import { isKnownPath } from "./sitePaths";

/** 推移グラフのページの URL（`/j1`・`/seasons/2025/j1`） */
const CHART_PAGE = /^(?:\/seasons\/[^/]+)?\/j[123]$/;

/** 以前の `section` の値 → 行き先のページ（推移グラフのページの後ろに付ける）と、残すクエリ */
const TARGETS: Record<string, { suffix: string; keep: readonly string[] }> = {
  standings: { suffix: "/standings", keep: ["table"] },
  results: { suffix: "/matches", keep: [] },
  next: { suffix: "/matches", keep: [] },
  scatter: { suffix: "/attack-defense", keep: [] },
};

/** chart・知らない値・行き先が無いときに残すクエリ */
const CHART_KEEP = ["view", "clubs", "focus"] as const;

/** 残すキーだけを、元の順・元の書き方のまま残したクエリ（先頭の "?" つき。残すものが無ければ空文字） */
function keepOnly(search: string, keep: readonly string[]): string {
  const kept = search
    .replace(/^\?/, "")
    .split("&")
    .filter((part) => keep.includes(decodeKey(part.split("=")[0])));
  return kept.length === 0 ? "" : `?${kept.join("&")}`;
}

function decodeKey(key: string): string {
  try {
    return decodeURIComponent(key.replace(/\+/g, " "));
  } catch {
    return key;
  }
}

/**
 * 以前の `?section=` 付きの推移グラフのページの URL の、新しい行き先（spec 4 章「画面 1：セクションのページ」の「以前の URL」。AC137）。
 * リダイレクトしないとき（`section` が無い・推移グラフのページでない）は null
 */
export function legacySectionRedirect(pathname: string, search: string): string | null {
  const path = pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;
  if (!CHART_PAGE.test(path) || !isKnownPath(path)) return null;
  const section = new URLSearchParams(search).get("section");
  if (section === null) return null;

  const target = Object.hasOwn(TARGETS, section) ? TARGETS[section] : undefined;
  if (target !== undefined && isKnownPath(path + target.suffix)) return path + target.suffix + keepOnly(search, target.keep);
  return path + keepOnly(search, CHART_KEEP);
}
