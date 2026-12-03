// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";
import sitemap from "@/app/sitemap";
import { getPastSeason, getSeason } from "@/lib/data";
import { listSitePaths } from "@/lib/sitePaths";
import { CATEGORIES } from "@/lib/types";

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("AC119 サイトマップ", () => {
  const paths = listSitePaths();

  it("最初の 6 つは / ・ /compare ・ /privacy ・ /j1 ・ /j1/results ・ J1 の最初のクラブ", () => {
    const firstJ1 = getSeason("j1").clubs[0].clubId;
    expect(paths.slice(0, 6)).toEqual(["/", "/compare", "/privacy", "/j1", "/j1/results", `/j1/clubs/${firstJ1}`]);
  });

  it("現行の J1・J2・J3 の全クラブの画面 3 を含む", () => {
    for (const category of CATEGORIES) {
      for (const club of getSeason(category).clubs) {
        expect(paths).toContain(`/${category}/clubs/${club.clubId}`);
      }
    }
  });

  it("過去シーズン・カップ戦のページを含む", () => {
    const club2020 = getPastSeason("2020", "j1")!.clubs[0].clubId;
    for (const p of [
      "/seasons/2025/j2",
      "/seasons/2025/j2/results",
      `/seasons/2020/j1/clubs/${club2020}`,
      "/cups/emperors",
      "/cups/acle/seasons/2024-2025",
    ]) {
      expect(paths).toContain(p);
    }
  });

  it("データの無いシーズン・リダイレクトだけの URL・設定は含まない", () => {
    for (const p of ["/seasons/2020/j3", "/seasons/2026-2027/j1", "/settings", "/cups", "/cups/emperors/seasons/2026"]) {
      expect(paths).not.toContain(p);
    }
  });

  it("各ページの generateStaticParams から作る URL と、ちょうど同じ集合になる（/ ・ /compare ・ /privacy を除く）", async () => {
    const pages = {
      category: await import("@/app/[category]/page"),
      results: await import("@/app/[category]/results/page"),
      club: await import("@/app/[category]/clubs/[clubId]/page"),
      pastCategory: await import("@/app/seasons/[season]/[category]/page"),
      pastResults: await import("@/app/seasons/[season]/[category]/results/page"),
      pastClub: await import("@/app/seasons/[season]/[category]/clubs/[clubId]/page"),
      cup: await import("@/app/cups/[cupId]/page"),
      pastCup: await import("@/app/cups/[cupId]/seasons/[season]/page"),
    };
    const fromPages = [
      ...pages.category.generateStaticParams().map((p) => `/${p.category}`),
      ...pages.results.generateStaticParams().map((p) => `/${p.category}/results`),
      ...pages.club.generateStaticParams().map((p) => `/${p.category}/clubs/${p.clubId}`),
      ...pages.pastCategory.generateStaticParams().map((p) => `/seasons/${p.season}/${p.category}`),
      ...pages.pastResults.generateStaticParams().map((p) => `/seasons/${p.season}/${p.category}/results`),
      ...pages.pastClub.generateStaticParams().map((p) => `/seasons/${p.season}/${p.category}/clubs/${p.clubId}`),
      ...pages.cup.generateStaticParams().map((p) => `/cups/${p.cupId}`),
      ...pages.pastCup.generateStaticParams().map((p) => `/cups/${p.cupId}/seasons/${p.season}`),
    ];
    const expected = new Set(["/", "/compare", "/privacy", ...fromPages]);
    expect(new Set(paths)).toEqual(expected);
  });

  it("重複が無い", () => {
    expect(new Set(paths).size).toBe(paths.length);
  });

  it("sitemap.xml は同じ数・同じ順の絶対 URL で、lastModified などは付けない", () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://www.jtabletrace.com");
    const entries = sitemap();
    expect(entries).toHaveLength(paths.length);
    entries.forEach((entry, i) => {
      expect(entry).toEqual({ url: `https://www.jtabletrace.com${paths[i]}` });
    });
  });
});
