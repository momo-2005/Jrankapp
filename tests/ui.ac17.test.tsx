import { cleanup, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { SeasonData } from "@/lib/types";
import { lastQueryKey } from "@/lib/viewState";
import { FIXTURES, seasonFor } from "./uiFixture";

vi.mock("next/navigation", () => ({
  redirect: vi.fn(),
  notFound: vi.fn(() => {
    throw new Error("NOT_FOUND");
  }),
}));

// 過去シーズンは 2025 の J1・J2 と 2020 の J1・J2 だけデータがある
const past = (season: string, category: "j1" | "j2"): SeasonData => ({ ...seasonFor(category), season });
const PAST: Record<string, Partial<Record<string, SeasonData>>> = {
  "2025": { j1: past("2025", "j1"), j2: past("2025", "j2") },
  "2020": { j1: past("2020", "j1"), j2: past("2020", "j2") },
};

vi.mock("@/lib/data", () => ({
  isCategory: (v: string) => v === "j1" || v === "j2" || v === "j3",
  getSeason: (c: "j1" | "j2" | "j3") => FIXTURES[c],
  getPastSeason: (s: string, c: string) => PAST[s]?.[c],
  getPastSeasonsOf: () => [],
  // 散布図の「前季と比べる」（AC96）の前季のデータ
  getAnySeason: (s: string, c: string) => PAST[s]?.[c],
  getAllSeasons: () => [...Object.values(FIXTURES), ...Object.values(PAST).flatMap((byCategory) => Object.values(byCategory))],
  findClub: (d: { clubs: { clubId: string }[] }, id: string) => d.clubs.find((c) => c.clubId === id),
}));

const categoryModule = await import("@/app/seasons/[season]/[category]/page");
// 順位表は別のページ（spec「画面 1：セクションのページ」）
const standingsModule = await import("@/app/seasons/[season]/[category]/standings/page");
const clubModule = await import("@/app/seasons/[season]/[category]/clubs/[clubId]/page");
const { default: CurrentCategoryPage } = await import("@/app/[category]/page");
const { seasonSwitchPath } = await import("@/components/SeasonSelect");
const { default: nextConfig } = await import("@/next.config");

const catParams = (season: string, category: string) => ({ params: Promise.resolve({ season, category }) }) as never;
const clubParams = (season: string, category: string, clubId: string) =>
  ({ params: Promise.resolve({ season, category, clubId }) }) as never;

beforeEach(() => {
  window.sessionStorage.clear();
});

// AC17：過去シーズンの閲覧
describe("AC17 過去シーズンの閲覧", () => {
  it("/seasons/2025/j2 に 2025 年 J2 のクラブだけが出て、見出しが「J2 2025 勝ち点・順位推移」になる", async () => {
    render(await categoryModule.default(catParams("2025", "j2")));

    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("J2 2025 勝ち点・順位推移");
    const panel = screen.getByRole("group", { name: "表示するクラブ" });
    expect(within(panel).getAllByRole("checkbox")).toHaveLength(PAST["2025"].j2!.clubs.length);
    for (const club of PAST["2025"].j2!.clubs) {
      expect(within(panel).getByRole("link", { name: `${club.name}の詳細` })).toHaveAttribute(
        "href",
        `/seasons/2025/j2/clubs/${club.clubId}`,
      );
    }
    // カテゴリタブは同じシーズンのまま
    const nav = screen.getByRole("navigation", { name: "カテゴリ" });
    expect(within(nav).getByRole("link", { name: "J1" })).toHaveAttribute("href", "/seasons/2025/j1");
    // 順位表（/seasons/2025/j2/standings）のクラブ名もそのシーズンの詳細へ
    cleanup();
    render(await standingsModule.default(catParams("2025", "j2")));
    const table = screen.getByRole("table");
    for (const link of within(table).getAllByRole("link")) {
      expect(link.getAttribute("href")).toMatch(/^\/seasons\/2025\/j2\/clubs\//);
    }
  });

  it("シーズン選択は新しい順で、現行シーズンは「2026–27（今季）」", async () => {
    render(await categoryModule.default(catParams("2025", "j2")));

    const select = screen.getByRole("combobox", { name: "シーズン" });
    expect(select).toHaveValue("2025");
    expect(within(select).getAllByRole("option").map((o) => o.textContent)).toEqual([
      "2026–27（今季）",
      "2025",
      "2024",
      "2023",
      "2022",
      "2021",
      "2020",
    ]);
  });

  it("シーズンを選ぶと同じカテゴリへ、そのシーズンに無いカテゴリなら J1 へ（クエリは引き継がない）", () => {
    expect(seasonSwitchPath("2025", "j2")).toBe("/seasons/2025/j2");
    expect(seasonSwitchPath("2020", "j3")).toBe("/seasons/2020/j1");
    expect(seasonSwitchPath("2026-2027", "j3")).toBe("/j3");
  });

  it("現行シーズンの見出しは「J1 2026–27 勝ち点・順位推移」", async () => {
    render(await CurrentCategoryPage({ params: Promise.resolve({ category: "j1" }), searchParams: Promise.resolve({}) } as never));
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("J1 2026–27 勝ち点・順位推移");
  });

  it("/seasons/2025/j2/clubs/{clubId} は 2025 年の試合一覧を出し、対戦相手・一覧へ戻るのリンクが /seasons/2025/ の下になる", async () => {
    window.sessionStorage.setItem(lastQueryKey("j2", "2025"), "?view=rank");
    render(await clubModule.default(clubParams("2025", "j2", "j2aa")));

    // 見出しの下のシーズン表記（攻撃と守備の推移のラベルにも「2025 J2」があるので場所を絞る）
    expect(screen.getByText("2025 J2", { selector: ".club-season" })).toBeInTheDocument();
    const region = screen.getByRole("region", { name: "節ごとの結果" });
    const opponents = within(region).getAllByRole("link");
    expect(opponents.length).toBeGreaterThan(0);
    for (const link of opponents) {
      expect(link.getAttribute("href")).toMatch(/^\/seasons\/2025\/j2\/clubs\/j2(bb|cc|dd)$/);
    }
    expect(screen.getByRole("link", { name: /一覧へ戻る/ })).toHaveAttribute("href", "/seasons/2025/j2?view=rank");
  });

  it("一覧へ戻るのクエリはシーズンごとに覚える（今季の状態を過去シーズンに持ち込まない）", async () => {
    window.sessionStorage.setItem(lastQueryKey("j2"), "?view=rank");
    render(await clubModule.default(clubParams("2025", "j2", "j2aa")));
    expect(screen.getByRole("link", { name: /一覧へ戻る/ })).toHaveAttribute("href", "/seasons/2025/j2");
  });

  it("/seasons/2026-2027/... は今までどおりの URL へリダイレクトされる", async () => {
    const redirects = await nextConfig.redirects!();
    expect(redirects).toContainEqual(
      expect.objectContaining({ source: "/seasons/2026-2027/:path*", destination: "/:path*" }),
    );
  });

  it("データの無いシーズン・カテゴリ・クラブは 404（/seasons/2020/j3、/seasons/2019/j1）", async () => {
    expect(categoryModule.dynamicParams).toBe(false);
    expect(clubModule.dynamicParams).toBe(false);
    const generated = categoryModule.generateStaticParams();
    expect(generated).toContainEqual({ season: "2025", category: "j2" });
    expect(generated).not.toContainEqual({ season: "2020", category: "j3" });
    expect(generated.some((p) => p.season === "2019" || p.season === "2026-2027")).toBe(false);

    await expect(categoryModule.default(catParams("2020", "j3"))).rejects.toThrow("NOT_FOUND");
    await expect(categoryModule.default(catParams("2019", "j1"))).rejects.toThrow("NOT_FOUND");
    await expect(clubModule.default(clubParams("2025", "j2", "nope"))).rejects.toThrow("NOT_FOUND");
  });
});
