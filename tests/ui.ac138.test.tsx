import { act, cleanup, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { SEASON } from "@/lib/config";
import type { SeasonData } from "@/lib/types";
import { URL_CHANGE } from "@/lib/urlSearch";
import { FIXTURES, seasonFor } from "./uiFixture";

vi.mock("next/navigation", () => ({
  redirect: vi.fn(),
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  usePathname: () => "/j1",
  notFound: vi.fn(() => {
    throw new Error("NOT_FOUND");
  }),
}));

/** 消化済みの試合が無い J3（開幕前。順位表・攻撃と守備のページが無い） */
const fresh = (base: SeasonData): SeasonData => ({
  ...base,
  matches: base.matches.filter((m) => m.status !== "finished").map((m) => ({ ...m, status: "scheduled" as const })),
});
const CURRENT: Record<string, SeasonData> = { j1: FIXTURES.j1, j2: FIXTURES.j2, j3: fresh(FIXTURES.j3) };
const PAST: Record<string, Partial<Record<string, SeasonData>>> = {
  "2025": { j1: { ...seasonFor("j1"), season: "2025" }, j2: { ...seasonFor("j2"), season: "2025" } },
  "2020": { j1: { ...seasonFor("j1"), season: "2020" }, j2: { ...seasonFor("j2"), season: "2020" } },
};

vi.mock("@/lib/data", () => ({
  isCategory: (v: string) => v === "j1" || v === "j2" || v === "j3",
  getSeason: (c: string) => CURRENT[c],
  getPastSeason: (s: string, c: string) => PAST[s]?.[c],
  getPastSeasonsOf: () => [],
  getAnySeason: (s: string, c: string) => (s === SEASON ? CURRENT[c] : PAST[s]?.[c]),
}));

const routes = {
  chart: await import("@/app/[category]/page"),
  standings: await import("@/app/[category]/standings/page"),
  matches: await import("@/app/[category]/matches/page"),
  attackDefense: await import("@/app/[category]/attack-defense/page"),
  results: await import("@/app/[category]/results/page"),
};
const { seasonSwitchHrefs } = await import("@/lib/pageLinks");

const params = (p: Record<string, string>) => ({ params: Promise.resolve(p), searchParams: Promise.resolve({}) }) as never;

/** カテゴリタブのリンク先 */
function categoryHref(name: string): string | null {
  const nav = screen.getByRole("navigation", { name: "カテゴリ" });
  return within(nav).getByRole("link", { name }).getAttribute("href");
}

/** 開いている URL を変える（ブラウザで読み直したときと同じく、URL の変化を知らせる） */
function openAt(url: string) {
  act(() => {
    window.history.replaceState(null, "", url);
    window.dispatchEvent(new Event(URL_CHANGE));
  });
}

beforeEach(() => {
  window.history.replaceState(null, "", "/j1");
  window.sessionStorage.clear();
});

// AC138：カテゴリタブとシーズン選択は同じページへ
describe("AC138 カテゴリタブとシーズン選択は同じページへ", () => {
  it("/j1/standings?table=home の J2 のリンク先は /j2/standings?table=home", async () => {
    render(await routes.standings.default(params({ category: "j1" })));
    openAt("/j1/standings?table=home");
    expect(categoryHref("J2")).toBe("/j2/standings?table=home");
  });

  it("/j1?view=rank&clubs=a,b&focus=a の J2 のリンク先は /j2?view=rank（clubs・focus は付かない）", async () => {
    render(await routes.chart.default(params({ category: "j1" })));
    openAt("/j1?view=rank&clubs=j1aa,j1bb&focus=j1aa");
    expect(categoryHref("J2")).toBe("/j2?view=rank");
  });

  it("攻撃と守備・対戦表のページは、クエリなしで同じページへ", async () => {
    render(await routes.attackDefense.default(params({ category: "j1" })));
    openAt("/j1/attack-defense?view=rank&table=home");
    expect(categoryHref("J2")).toBe("/j2/attack-defense");
    cleanup();
    render(await routes.results.default(params({ category: "j1" })));
    openAt("/j1/results?table=home");
    expect(categoryHref("J2")).toBe("/j2/results");
  });

  it("J3 が開幕前なら、/j1/standings の J3 のリンク先は推移グラフのページ /j3（table も付けない）", async () => {
    render(await routes.standings.default(params({ category: "j1" })));
    openAt("/j1/standings?table=home");
    expect(categoryHref("J3")).toBe("/j3");
    cleanup();
    // 節ごとの試合のページは J3 にもあるので、そのまま
    render(await routes.matches.default(params({ category: "j1" })));
    expect(categoryHref("J3")).toBe("/j3/matches");
  });

  it("シーズン選択：/j1/standings で 2025 は /seasons/2025/j1/standings、/j3/matches で 2020 は /seasons/2020/j1/matches（クエリなし）", () => {
    expect(seasonSwitchHrefs("standings", "j1")["2025"]).toBe("/seasons/2025/j1/standings");
    expect(seasonSwitchHrefs("matches", "j3")["2020"]).toBe("/seasons/2020/j1/matches");
    expect(seasonSwitchHrefs("results", "j1")["2025"]).toBe("/seasons/2025/j1/results");
    // 現行シーズンの J3 には順位表のページが無いので、推移グラフのページへ
    expect(seasonSwitchHrefs("standings", "j3")[SEASON]).toBe("/j3");
  });

  it("シーズン選択で選ぶと、サーバーで決めた行き先へ移る", async () => {
    const assign = vi.fn();
    const original = window.location;
    Object.defineProperty(window, "location", { configurable: true, value: { ...original, assign } });
    try {
      render(await routes.standings.default(params({ category: "j1" })));
      const select = screen.getByRole("combobox", { name: "シーズン" });
      act(() => {
        (select as HTMLSelectElement).value = "2025";
        select.dispatchEvent(new Event("change", { bubbles: true }));
      });
      expect(assign).toHaveBeenCalledWith("/seasons/2025/j1/standings");
    } finally {
      Object.defineProperty(window, "location", { configurable: true, value: original });
    }
  });
});
