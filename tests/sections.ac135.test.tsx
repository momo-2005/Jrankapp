import { cleanup, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { SEASON } from "@/lib/config";
import type { SeasonData } from "@/lib/types";
import { FIXTURES, seasonFor } from "./uiFixture";

vi.mock("next/navigation", () => ({
  redirect: vi.fn(),
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  usePathname: () => "/j1",
  notFound: vi.fn(() => {
    throw new Error("NOT_FOUND");
  }),
}));

/** 消化済みの試合が無く、予定の試合だけがある J3（開幕前） */
const fresh = (base: SeasonData): SeasonData => ({
  ...base,
  matches: base.matches.filter((m) => m.status !== "finished").map((m) => ({ ...m, status: "scheduled" as const })),
});

const CURRENT: Record<string, SeasonData> = { j1: FIXTURES.j1, j2: FIXTURES.j2, j3: fresh(FIXTURES.j3) };
const PAST: Record<string, Partial<Record<string, SeasonData>>> = {
  "2025": { j1: { ...seasonFor("j1"), season: "2025" }, j2: { ...seasonFor("j2"), season: "2025" } },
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
  pastStandings: await import("@/app/seasons/[season]/[category]/standings/page"),
};
const { default: nextConfig } = await import("@/next.config");

const params = (p: Record<string, string>) => ({ params: Promise.resolve(p), searchParams: Promise.resolve({}) }) as never;

/** セクションタブ（読み上げ名「表示する内容」）のリンクの [文字, href, aria-current] */
function sectionTabs(): [string, string | null, string | null][] {
  const nav = screen.getByRole("navigation", { name: "表示する内容" });
  return within(nav)
    .getAllByRole("link")
    .map((a) => [a.textContent ?? "", a.getAttribute("href"), a.getAttribute("aria-current")]);
}

beforeEach(() => {
  window.history.replaceState(null, "", "/j1");
  window.sessionStorage.clear();
});

// AC135：セクションのページ
describe("AC135 セクションのページ", () => {
  it("/j1/standings・/j1/matches・/j1/attack-defense の見出し", async () => {
    render(await routes.standings.default(params({ category: "j1" })));
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("J1 2026–27 順位表");
    cleanup();
    render(await routes.matches.default(params({ category: "j1" })));
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("J1 2026–27 試合結果・日程");
    cleanup();
    render(await routes.attackDefense.default(params({ category: "j1" })));
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("J1 2026–27 攻撃と守備（得点・失点）");
  });

  it("どのページも 見出しの行・状況の文・カテゴリタブ・セクションタブ の順で、セクションタブは 5 つのページのリンク（と最後に「データを比較」。AC176）で今のページだけ aria-current", async () => {
    const cases = [
      [routes.chart, "推移グラフ"],
      [routes.standings, "順位表"],
      [routes.matches, "節ごとの試合"],
      [routes.attackDefense, "攻撃と守備"],
      [routes.results, "対戦表"],
    ] as const;
    for (const [route, current] of cases) {
      const { container } = render(await route.default(params({ category: "j1" })));
      const head = container.querySelector(".page-head")!;
      const status = container.querySelector("p.page-status")!;
      const categoryTabs = screen.getByRole("navigation", { name: "カテゴリ" });
      const tabsNav = screen.getByRole("navigation", { name: "表示する内容" });
      // HTML の順：見出しの行 → 状況の文 → カテゴリタブ → セクションタブ
      expect(head.compareDocumentPosition(status) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
      expect(status.compareDocumentPosition(categoryTabs) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
      expect(categoryTabs.compareDocumentPosition(tabsNav) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
      expect(sectionTabs()).toEqual(
        [
          ["推移グラフ", "/j1"],
          ["順位表", "/j1/standings"],
          ["節ごとの試合", "/j1/matches"],
          ["攻撃と守備", "/j1/attack-defense"],
          ["対戦表", "/j1/results"],
          // 比較ページへの入口はいつも最後で、今のページの印は付かない（AC176）
          ["データを比較", "/compare"],
        ].map(([name, href]) => [name, href, name === current ? "page" : null]),
      );
      // ページのタブ（role="tab" のセクションタブ）と、隠したセクションの入れ物は無い
      for (const name of ["推移グラフ", "順位表", "節ごとの試合", "攻撃と守備"]) expect(screen.queryByRole("tab", { name })).toBeNull();
      expect(container.querySelector(".section-panel")).toBeNull();
      cleanup();
    }
  });

  it("推移グラフのページ（/j1）の HTML には、順位表・節ごとの試合・散布図の中身が無い。対戦表のページに「一覧へ戻る」は無い", async () => {
    const { container } = render(await routes.chart.default(params({ category: "j1" })));
    expect(container.querySelector(".standings")).toBeNull();
    expect(screen.queryByRole("region", { name: /^第\d+節の試合$/ })).toBeNull();
    expect(screen.queryByRole("region", { name: "攻撃と守備" })).toBeNull();
    expect(container.querySelector(".progress")).not.toBeNull();
    cleanup();
    render(await routes.results.default(params({ category: "j1" })));
    expect(screen.queryByRole("link", { name: "一覧へ戻る" })).toBeNull();
  });

  it("消化済みの試合が無いカテゴリでは、順位表・攻撃と守備のページは 404 で、セクションタブは 推移グラフ・節ごとの試合・対戦表（と「データを比較」）だけ", async () => {
    await expect(routes.standings.default(params({ category: "j3" }))).rejects.toThrow("NOT_FOUND");
    await expect(routes.attackDefense.default(params({ category: "j3" }))).rejects.toThrow("NOT_FOUND");
    expect(routes.standings.generateStaticParams()).toEqual([{ category: "j1" }, { category: "j2" }]);
    expect(routes.matches.generateStaticParams()).toContainEqual({ category: "j3" });
    render(await routes.matches.default(params({ category: "j3" })));
    expect(sectionTabs().map(([name, href]) => [name, href])).toEqual([
      ["推移グラフ", "/j3"],
      ["節ごとの試合", "/j3/matches"],
      ["対戦表", "/j3/results"],
      ["データを比較", "/compare"],
    ]);
    expect(routes.standings.dynamicParams).toBe(false);
  });

  it("過去シーズン /seasons/2025/j2/standings も同じ形。データの無いシーズンは 404", async () => {
    render(await routes.pastStandings.default(params({ season: "2025", category: "j2" })));
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("J2 2025 順位表");
    expect(sectionTabs().find(([name]) => name === "順位表")).toEqual(["順位表", "/seasons/2025/j2/standings", "page"]);
    await expect(routes.pastStandings.default(params({ season: "2020", category: "j3" }))).rejects.toThrow("NOT_FOUND");
    expect(routes.pastStandings.generateStaticParams()).toEqual([
      { season: "2025", category: "j1" },
      { season: "2025", category: "j2" },
    ]);
  });

  it("/seasons/2026-2027/j1/standings は /j1/standings へリダイレクトする（現行シーズンの /seasons/ の下はすべて）", async () => {
    const redirects = await nextConfig.redirects!();
    const rule = redirects.find((r) => r.source === `/seasons/${SEASON}/:path*`);
    expect(rule?.destination).toBe("/:path*");
  });

  it("セクションのページの正規の URL（canonical）はクエリなしのそのページ（AC140）", async () => {
    const meta = await routes.standings.generateMetadata(params({ category: "j1" }));
    expect(meta.alternates?.canonical).toBe("/j1/standings");
    const pastMeta = await routes.pastStandings.generateMetadata(params({ season: "2025", category: "j2" }));
    expect(pastMeta.alternates?.canonical).toBe("/seasons/2025/j2/standings");
  });
});
