// OG 画像の日本語フォント（spec 3 章）。同梱すると ImageResponse の上限を超えるので、描く文字だけを取得する
type FetchLike = (url: string, init?: RequestInit) => Promise<Pick<Response, "ok" | "status" | "text" | "arrayBuffer">>;

/** Google Fonts が応答しないとき、画像のリクエストを止めたままにしない */
export const FONT_TIMEOUT_MS = 5000;

export const FONT_FAMILY = "Noto Sans JP";

/** Google Fonts の CSS API から、text に含まれる文字だけの Noto Sans JP（太字）を取得する。失敗したら例外 */
export async function loadOgFont(text: string, fetchImpl: FetchLike = fetch): Promise<ArrayBuffer> {
  const cssUrl = `https://fonts.googleapis.com/css2?family=Noto+Sans+JP:wght@700&text=${encodeURIComponent(text)}`;
  const css = await fetchImpl(cssUrl, { signal: AbortSignal.timeout(FONT_TIMEOUT_MS) });
  if (!css.ok) throw new Error(`フォントの CSS の取得に失敗しました（HTTP ${css.status}）`);
  // ImageResponse は woff2 を読めないので、truetype / opentype の URL だけを使う
  const src = /src: url\(([^)]+)\) format\('(?:truetype|opentype)'\)/.exec(await css.text())?.[1];
  if (!src) throw new Error("フォントの CSS に truetype の URL がありません");
  const font = await fetchImpl(src, { signal: AbortSignal.timeout(FONT_TIMEOUT_MS) });
  if (!font.ok) throw new Error(`フォントの取得に失敗しました（HTTP ${font.status}）`);
  return font.arrayBuffer();
}
