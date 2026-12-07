// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";
import sitemap from "@/app/sitemap";
import { getCupData } from "@/lib/cupData";
import { CUPS } from "@/lib/cups";
import { getPastSeason, getSeason } from "@/lib/data";
import { listSitemapEntries, listSitePaths } from "@/lib/sitePaths";
import { CATEGORIES, CUP_IDS } from "@/lib/types";

afterEach(() => {
  vi.unstubAllEnvs();
});

type Source = { matches: readonly { status: string; kickoff: string }[] };

/** finished の試合の kickoff の最大（時刻の順に並べて最後）。無ければ undefined */
function expectedLast(...sources: Source[]): string | undefined {
  const kickoffs = sources.flatMap((s) => s.matches.filter((m) => m.status === "finished").map((m) => m.kickoff));
  return kickoffs.sort((a, b) => new Date(a).getTime() - new Date(b).getTime()).at(-1);
}

describe("AC158 サイトマップの更新日", () => {
  const entries = listSitemapEntries();
  const byPath = new Map(entries.map((e) => [e.path, e]));

  it("path の並びは listSitePaths() と同じ", () => {
    expect(entries.map((e) => e.path)).toEqual(listSitePaths());
  });

  it("/j2・/j2/standings・/j2/clubs/{クラブ} は現行の J2 の finished の試合の kickoff の最大", () => {
    const j2 = getSeason("j2");
    const expected = expectedLast(j2);
    expect(expected).toBeDefined();
    expect(byPath.get("/j2")?.lastModified).toBe(expected);
    expect(byPath.get("/j2/standings")?.lastModified).toBe(expected);
    expect(byPath.get(`/j2/clubs/${j2.clubs[0].clubId}`)?.lastModified).toBe(expected);
  });

  it("/seasons/2025/j1 は 2025 年の J1 の同じ値", () => {
    const data = getPastSeason("2025", "j1")!;
    expect(byPath.get("/seasons/2025/j1")?.lastModified).toBe(expectedLast(data));
  });

  it("/cups/emperors は現行の天皇杯の同じ値", () => {
    const data = getCupData("emperors", CUPS.emperors.currentSeason)!;
    const entry = byPath.get("/cups/emperors")!;
    expect(entry.lastModified).toBe(expectedLast(data));
  });

  it("/schedule は現行の J1〜J3 と現行の各大会の同じ値の最大", () => {
    const sources: Source[] = [
      ...CATEGORIES.map(getSeason),
      ...CUP_IDS.flatMap((cupId) => getCupData(cupId, CUPS[cupId].currentSeason) ?? []),
    ];
    expect(byPath.get("/schedule")?.lastModified).toBe(expectedLast(...sources));
  });

  it("/compare・/privacy には lastModified が無い", () => {
    expect(byPath.get("/compare")).toEqual({ path: "/compare" });
    expect(byPath.get("/privacy")).toEqual({ path: "/privacy" });
  });

  it("finished の試合が 1 つも無いデータのパスには lastModified が無い（大会ページで確かめる）", () => {
    for (const cupId of CUP_IDS) {
      for (const season of [CUPS[cupId].currentSeason, ...CUPS[cupId].pastSeasons]) {
        const data = getCupData(cupId, season);
        if (!data) continue;
        const path = season === CUPS[cupId].currentSeason ? `/cups/${cupId}` : `/cups/${cupId}/seasons/${season}`;
        const entry = byPath.get(path)!;
        if (expectedLast(data) === undefined) expect(entry).not.toHaveProperty("lastModified");
        else expect(entry.lastModified).toBe(expectedLast(data));
      }
    }
  });

  it("app/sitemap.ts は lastModified のあるエントリだけに同じ値の lastModified を付ける", () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://www.jtabletrace.com");
    const result = sitemap();
    expect(result).toHaveLength(entries.length);
    result.forEach((item, i) => {
      expect(item.url).toBe(`https://www.jtabletrace.com${entries[i].path}`);
      if (entries[i].lastModified === undefined) expect(item).not.toHaveProperty("lastModified");
      else expect(item.lastModified).toBe(entries[i].lastModified);
    });
  });
});
