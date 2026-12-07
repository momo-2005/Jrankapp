// @vitest-environment node
import { describe, expect, it, vi } from "vitest";

// 現行の天皇杯を「予定の試合だけ」のデータに差し替えて、finished が 0 件のときを確かめる（AC158）
vi.mock("@/lib/cupData", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/cupData")>();
  const { CUPS } = await import("@/lib/cups");
  return {
    ...actual,
    getCupData: (cup: Parameters<typeof actual.getCupData>[0], season: string) => {
      const data = actual.getCupData(cup, season);
      if (cup !== "emperors" || season !== CUPS.emperors.currentSeason || !data) return data;
      return {
        ...data,
        matches: data.matches.map((m) => ({ ...m, status: "scheduled", homeScore: null, awayScore: null, decidedBy: null })),
      };
    },
  };
});

const { listSitemapEntries } = await import("@/lib/sitePaths");

describe("AC158 サイトマップの更新日（finished の試合が無いデータ）", () => {
  it("finished の試合が 1 つも無い大会のパスには lastModified が無い", () => {
    expect(listSitemapEntries().find((e) => e.path === "/cups/emperors")).toEqual({ path: "/cups/emperors" });
  });
});
