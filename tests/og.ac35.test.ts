// @vitest-environment node
import { readFileSync } from "node:fs";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { SeasonData } from "@/lib/types";
import { seasonFor } from "./uiFixture";

const DATA: Record<string, SeasonData> = { "2026-2027:j1": seasonFor("j1") };

vi.mock("@/lib/data", () => ({
  isCategory: (v: string) => v === "j1" || v === "j2" || v === "j3",
  getSeason: (c: string) => DATA[`2026-2027:${c}`],
  getPastSeason: (s: string, c: string) => DATA[`${s}:${c}`],
  getPastSeasonsOf: () => [],
  getAnySeason: (s: string, c: string) => DATA[`${s}:${c}`],
  findClub: (d: SeasonData, id: string) => d.clubs.find((c) => c.clubId === id),
}));

const { GET } = await import("@/app/og/route");
const { resolveOgCard, categoryOgPath } = await import("@/lib/og");

const FONT = readFileSync(path.join(process.cwd(), "node_modules/next/dist/compiled/@vercel/og/Geist-Regular.ttf"));
const realFetch = globalThis.fetch;
afterEach(() => vi.unstubAllGlobals());

// AC35：OG 画像の view=gap
describe("AC35 首位との差（OG 画像）", () => {
  const query = "page=category&season=2026-2027&category=j1&view=gap";

  it("page=category&view=gap の中身は、各クラブの首位との差の線", () => {
    const card = resolveOgCard(new URLSearchParams(query))!;
    expect(card.mode).toBe("gap");
    expect(card.subtitle).toBe("首位との差・4 クラブ");
    // uiFixture の首位との差（aa・bb・cc・dd の順）
    expect(card.lines.map((l) => l.values)).toEqual([
      [0, 0, 0],
      [3, 3, 4],
      [2, 5, 5],
      [2, 5, 6],
    ]);
    // 最大の差 6 → 目盛りの下端 10
    expect(card.yMax).toBe(10);
  });

  it("GET /og?…&view=gap は PNG を返す", async () => {
    vi.stubGlobal("fetch", async (input: string | URL | Request, init?: RequestInit) => {
      const url = String(input instanceof Request ? input.url : input);
      if (!url.startsWith("https://fonts.")) return realFetch(input, init);
      if (url.startsWith("https://fonts.googleapis.com/")) {
        return new Response("@font-face { src: url(https://fonts.gstatic.com/l/font?kit=test) format('truetype'); }");
      }
      return new Response(FONT);
    });
    const res = await GET(new Request(`http://localhost:3000/og?${query}`));
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toBe("image/png");
  });

  it("画面 1 の og:image の URL に view=gap が入る", () => {
    expect(categoryOgPath(DATA["2026-2027:j1"], { view: "gap" })).toBe(
      "/og?page=category&season=2026-2027&category=j1&view=gap",
    );
  });
});
