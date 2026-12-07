// @vitest-environment node
import { NextRequest } from "next/server";
import { describe, expect, it, vi } from "vitest";
import type { SeasonData } from "@/lib/types";
import { FIXTURES, seasonFor } from "./uiFixture";

/** 消化済みの試合が無い J3（開幕前。順位表のページが無い） */
const fresh = (base: SeasonData): SeasonData => ({
  ...base,
  matches: base.matches.filter((m) => m.status !== "finished").map((m) => ({ ...m, status: "scheduled" as const })),
});

vi.mock("@/lib/data", () => {
  const CURRENT: Record<string, SeasonData> = { j1: FIXTURES.j1, j2: FIXTURES.j2, j3: fresh(FIXTURES.j3) };
  const PAST: Record<string, Partial<Record<string, SeasonData>>> = {
    "2025": { j1: { ...seasonFor("j1"), season: "2025" }, j2: { ...seasonFor("j2"), season: "2025" } },
  };
  return {
    isCategory: (v: string) => v === "j1" || v === "j2" || v === "j3",
    getSeason: (c: string) => CURRENT[c],
    getPastSeason: (s: string, c: string) => PAST[s]?.[c],
  };
});

const { proxy } = await import("@/proxy");

/** Proxy に通して [ステータス, Location のパスとクエリ] */
function visit(url: string): [number, string | null] {
  const response = proxy(new NextRequest(`https://www.jtabletrace.com${url}`));
  const location = response.headers.get("location");
  return [response.status, location === null ? null : location.replace("https://www.jtabletrace.com", "")];
}

// AC137：以前の ?section= の URL
describe("AC137 以前の ?section= の URL", () => {
  it.each([
    ["/j1?section=standings&table=home&view=rank", "/j1/standings?table=home"],
    ["/j1?section=results", "/j1/matches"],
    ["/j1?section=next", "/j1/matches"],
    ["/seasons/2025/j2?section=scatter&clubs=a", "/seasons/2025/j2/attack-defense"],
    ["/j1?section=chart&view=rank", "/j1?view=rank"],
    ["/j1?section=xyz", "/j1"],
    // 開幕前のカテゴリには順位表のページが無いので、推移グラフのページへ
    ["/j3?section=standings&view=rank", "/j3?view=rank"],
  ])("%s は %s へ 308", (from, to) => {
    expect(visit(from)).toEqual([308, to]);
  });

  it("推移グラフのページで残すクエリは元の順のまま", () => {
    expect(visit("/j1?focus=j1aa&section=chart&clubs=j1aa,j1bb&table=home&view=gap")).toEqual([308, "/j1?focus=j1aa&clubs=j1aa,j1bb&view=gap"]);
  });

  it("section の無い URL・推移グラフのページ以外はリダイレクトしない", () => {
    expect(visit("/j1?view=rank")).toEqual([200, null]);
    expect(visit("/j1/standings?section=results")).toEqual([200, null]);
    // 知らない URL は今までどおり 404
    expect(visit("/j9?section=standings")[0]).toBe(404);
  });
});
