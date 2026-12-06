import { type NextRequest, NextResponse } from "next/server";
import { legacySectionRedirect } from "@/lib/legacySection";
import { isKnownPath } from "@/lib/sitePaths";

/**
 * どのルートにも当たらないパス。ここへ書き換えると、Next.js がページを描画する前に 404 を返す
 * （`[category]` の子に `not` は無いため。`/xyz` のように 1 段の URL は `[category]` に当たってしまい、
 * ルートの loading.tsx がストリーミングを始めると 404 の画面でもステータスが 200 のままになる）
 */
export const NOT_FOUND_PATH = "/404/not/found";

/**
 * 存在しない URL は HTTP 404（spec 4 章「全画面共通：検索エンジン向けの情報」・5.14。AC121）。
 * ページの描画（ストリーミング）が始まる前に URL を確かめる
 */
export function proxy(request: NextRequest): NextResponse {
  // 以前の ?section= 付きの URL は、新しいセクションのページへ恒久的なリダイレクト（AC137）
  const legacy = legacySectionRedirect(request.nextUrl.pathname, request.nextUrl.search);
  if (legacy !== null) return NextResponse.redirect(new URL(legacy, request.url), 308);
  if (isKnownPath(request.nextUrl.pathname)) return NextResponse.next();
  return NextResponse.rewrite(new URL(NOT_FOUND_PATH, request.url), { status: 404 });
}

export const config = {
  // /_next/・/_vercel/（Web Analytics）の下と、ちょうど /og・robots.txt・sitemap.xml・アイコンだけは通さない。
  // それ以外のドットを含む URL（/wp-login.php など）や /og/… は通して、知らない URL として 404 にする
  matcher: [
    "/((?!_next/|_vercel/|(?:og|robots\\.txt|sitemap\\.xml|favicon\\.ico|icon\\.svg|apple-icon\\.png)$).*)",
  ],
};
