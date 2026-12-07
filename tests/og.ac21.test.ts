// @vitest-environment node
import { readFileSync } from "node:fs";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { SeasonData } from "@/lib/types";
import { seasonFor } from "./uiFixture";

const DATA: Record<string, SeasonData> = {
  "2026-2027:j1": seasonFor("j1"),
  "2026-2027:j2": seasonFor("j2"),
  "2025:j2": { ...seasonFor("j2"), season: "2025" },
};

vi.mock("@/lib/data", () => ({
  isCategory: (v: string) => v === "j1" || v === "j2" || v === "j3",
  getSeason: (c: string) => DATA[`2026-2027:${c}`],
  getPastSeason: (s: string, c: string) => DATA[`${s}:${c}`],
  getPastSeasonsOf: () => [],
  getAnySeason: (s: string, c: string) => DATA[`${s}:${c}`],
  findClub: (d: SeasonData, id: string) => d.clubs.find((c) => c.clubId === id),
}));

const { GET } = await import("@/app/og/route");
const currentCategory = await import("@/app/[category]/page");
const pastCategory = await import("@/app/seasons/[season]/[category]/page");
const currentClub = await import("@/app/[category]/clubs/[clubId]/page");
const compare = await import("@/app/compare/page");

// next/og に同梱のフォント（日本語の字形は無いが、PNG を作れることは確かめられる）
const FONT = readFileSync(path.join(process.cwd(), "node_modules/next/dist/compiled/@vercel/og/Geist-Regular.ttf"));
const FONT_URL = "https://fonts.gstatic.com/l/font?kit=test";
let fontRequests: string[];

const realFetch = globalThis.fetch;

/** Google Fonts への取得だけを差し替える（@vercel/og が wasm を読む fetch はそのまま通す） */
function stubFonts(ok = true) {
  vi.stubGlobal("fetch", async (input: string | URL | Request, init?: RequestInit) => {
    const url = String(input instanceof Request ? input.url : input);
    if (!url.startsWith("https://fonts.")) return realFetch(input, init);
    fontRequests.push(url);
    if (!ok) return new Response("error", { status: 503 });
    if (url.startsWith("https://fonts.googleapis.com/")) {
      return new Response(`@font-face { src: url(${FONT_URL}) format('truetype'); }`);
    }
    return new Response(FONT);
  });
}

beforeEach(() => {
  fontRequests = [];
  vi.stubEnv("NEXT_PUBLIC_SITE_URL", "");
  vi.stubEnv("VERCEL_PROJECT_PRODUCTION_URL", "");
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

const og = (query: string) => GET(new Request(`http://localhost:3000/og?${query}`));

/** PNG の IHDR から幅・高さを読む */
async function pngSize(res: Response) {
  const buf = Buffer.from(await res.arrayBuffer());
  expect(buf.subarray(0, 8)).toEqual(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
  return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
}

const imageOf = (metadata: { openGraph?: unknown }) =>
  ((metadata.openGraph as { images: { url: string }[] }).images[0]).url;

// AC21：OG 画像
describe("AC21 OG 画像", () => {
  it("GET /og?page=category&season=2025&category=j2 は 1200×630 の PNG を CDN に 1 時間置ける形で返す", async () => {
    stubFonts();
    const res = await og("page=category&season=2025&category=j2");

    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toBe("image/png");
    expect(res.headers.get("cache-control")).toBe("public, max-age=0, s-maxage=3600");
    expect(await pngSize(res)).toEqual({ width: 1200, height: 630 });
    // フォントは描く文字だけを Google Fonts から取る
    expect(fontRequests[0]).toMatch(/^https:\/\/fonts\.googleapis\.com\/css2\?family=Noto\+Sans\+JP:wght@700&text=/);
    expect(decodeURIComponent(fontRequests[0])).toContain("第");
    expect(fontRequests[1]).toBe(FONT_URL);
  });

  it("page=club・page=compare も PNG を返す", async () => {
    stubFonts();
    expect((await og("page=club&season=2026-2027&category=j1&clubId=j1aa")).status).toBe(200);
    expect((await og("page=compare&items=2026-2027:j1:j1aa,2025:j2:j2aa&view=rank")).status).toBe(200);
    expect((await og("page=compare")).status).toBe(200);
  });

  it.each([
    ["page が無い", "season=2025&category=j2"],
    ["知らない page", "page=home&season=2025&category=j2"],
    ["データの無い season", "page=category&season=2019&category=j1"],
    ["知らない category", "page=category&season=2025&category=j4"],
    ["clubId が無い", "page=club&season=2025&category=j2"],
    ["データの無い clubId", "page=club&season=2025&category=j2&clubId=nope"],
  ])("%s は 404", async (_, query) => {
    stubFonts();
    expect((await og(query)).status).toBe(404);
    expect(fontRequests).toEqual([]);
  });

  it("フォントの取得に失敗したら 500 と Cache-Control: no-store", async () => {
    stubFonts(false);
    const res = await og("page=category&season=2025&category=j2");
    expect(res.status).toBe(500);
    expect(res.headers.get("cache-control")).toBe("no-store");
  });

  it("画面 1 の og:image は今の view・clubs を入れた /og の絶対 URL（知らない clubId は除く）で、twitter:card は summary_large_image", async () => {
    const meta = await currentCategory.generateMetadata({
      params: Promise.resolve({ category: "j1" }),
      searchParams: Promise.resolve({ view: "rank", clubs: "j1aa,zzz,j1cc", focus: "j1aa" }),
    } as never);
    expect(imageOf(meta)).toBe(
      "http://localhost:3000/og?page=category&season=2026-2027&category=j1&view=rank&clubs=j1aa%2Cj1cc",
    );
    expect(meta.twitter).toMatchObject({ card: "summary_large_image" });
  });

  it("全クラブ選択・勝ち点推移のときは view・clubs を省き、過去シーズンは season に年が入る", async () => {
    const meta = await pastCategory.generateMetadata({
      params: Promise.resolve({ season: "2025", category: "j2" }),
      searchParams: Promise.resolve({}),
    } as never);
    expect(imageOf(meta)).toBe("http://localhost:3000/og?page=category&season=2025&category=j2");
  });

  it("画面 3 と画面 4 の og:image", async () => {
    const club = await currentClub.generateMetadata({
      params: Promise.resolve({ category: "j1", clubId: "j1bb" }),
    } as never);
    expect(imageOf(club)).toBe("http://localhost:3000/og?page=club&season=2026-2027&category=j1&clubId=j1bb");

    const cmp = await compare.generateMetadata({
      searchParams: Promise.resolve({ items: "2026-2027:j1:j1aa,2019:j1:x,2025:j2:j2bb", view: "rank" }),
    } as never);
    expect(imageOf(cmp)).toBe(
      `http://localhost:3000/og?page=compare&items=${encodeURIComponent("2026-2027:j1:j1aa,2025:j2:j2bb")}&view=rank`,
    );
    expect(cmp.twitter).toMatchObject({ card: "summary_large_image" });
  });

  it("サイトの URL は NEXT_PUBLIC_SITE_URL → VERCEL_PROJECT_PRODUCTION_URL の順", async () => {
    const { siteUrl } = await import("@/lib/site");
    expect(siteUrl({ NEXT_PUBLIC_SITE_URL: "https://jrank.example", VERCEL_PROJECT_PRODUCTION_URL: "x.vercel.app" })).toBe(
      "https://jrank.example",
    );
    expect(siteUrl({ VERCEL_PROJECT_PRODUCTION_URL: "x.vercel.app" })).toBe("https://x.vercel.app");
    expect(siteUrl({})).toBe("http://localhost:3000");
  });
});
