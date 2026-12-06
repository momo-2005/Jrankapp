import { cleanup, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { FIXTURES } from "./uiFixture";

const replace = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace }),
  redirect: vi.fn((url: string) => {
    throw new Error(`REDIRECT:${url}`);
  }),
  notFound: vi.fn(() => {
    throw new Error("NOT_FOUND");
  }),
}));

vi.mock("next/server", () => ({ connection: vi.fn(async () => {}) }));

vi.mock("@/lib/data", () => ({
  isCategory: (v: string) => v === "j1" || v === "j2" || v === "j3",
  getSeason: (c: "j1" | "j2" | "j3") => FIXTURES[c],
  // 散布図の「前季と比べる」（AC96）の前季のデータ。このテストでは前季なし
  getAnySeason: () => undefined,
  getAllSeasons: () => [FIXTURES.j1, FIXTURES.j2, FIXTURES.j3],
  findClub: (d: { clubs: { clubId: string }[] }, id: string) => d.clubs.find((c) => c.clubId === id),
}));

const { default: Home } = await import("@/app/page");
const { default: CategoryPage } = await import("@/app/[category]/page");
// 順位表は別のページ（spec「画面 1：セクションのページ」）
const { default: StandingsPage } = await import("@/app/[category]/standings/page");

const params = (category: string) => ({ params: Promise.resolve({ category }) }) as never;

// AC4：/j2 を開くと J2 のデータにあるクラブだけがグラフ・クラブ選択パネル・順位表に出る。/ はリダイレクトせずホームページを出す（AC79）
describe("AC4 カテゴリ切り替え", () => {
  it("/ はリダイレクトせず、ホームページを出す", async () => {
    window.localStorage.clear();
    render(await Home({ searchParams: Promise.resolve({}) } as never));
    expect(replace).not.toHaveBeenCalled();
    expect(screen.getByRole("heading", { level: 1, name: "Jリーグ 勝ち点・順位推移" })).toBeInTheDocument();
  });

  it("/j2 ではクラブ選択パネルに、/j2/standings では順位表に J2 のクラブだけが出る", async () => {
    render(await CategoryPage(params("j2")));
    const j2Ids = FIXTURES.j2.clubs.map((c) => c.clubId);

    const panel = screen.getByRole("group", { name: "表示するクラブ" });
    expect(within(panel).getAllByRole("checkbox")).toHaveLength(j2Ids.length);
    for (const club of FIXTURES.j2.clubs) {
      expect(within(panel).getByRole("link", { name: `${club.name}の詳細` })).toHaveAttribute(
        "href",
        `/j2/clubs/${club.clubId}`,
      );
    }

    // J1・J3 のクラブは推移グラフのページのどこにも出ない
    for (const other of [...FIXTURES.j1.clubs, ...FIXTURES.j3.clubs]) {
      expect(screen.queryByText(other.shortName)).toBeNull();
      expect(screen.queryByText(other.name)).toBeNull();
    }

    cleanup();
    const { container } = render(await StandingsPage(params("j2")));
    const tableIds = [...container.querySelectorAll("tr[data-club-id]")].map((tr) =>
      tr.getAttribute("data-club-id"),
    );
    expect(tableIds.sort()).toEqual([...j2Ids].sort());

    // J1・J3 のクラブは順位表のページのどこにも出ない
    for (const other of [...FIXTURES.j1.clubs, ...FIXTURES.j3.clubs]) {
      expect(screen.queryByText(other.shortName)).toBeNull();
      expect(screen.queryByText(other.name)).toBeNull();
    }
  });

  it("/j2 のグラフには J2 のクラブの線だけが出る", async () => {
    const { container } = render(await CategoryPage(params("j2")));
    const lines = [...container.querySelectorAll(".club-line")].map((el) =>
      [...el.classList].find((c) => c.startsWith("club-line-"))!.replace("club-line-", ""),
    );
    expect(lines.sort()).toEqual(FIXTURES.j2.clubs.map((c) => c.clubId).sort());
  });

  it("カテゴリタブは現在のカテゴリを示し、各カテゴリへリンクする", async () => {
    render(await CategoryPage(params("j2")));
    const nav = screen.getByRole("navigation", { name: "カテゴリ" });
    expect(within(nav).getByRole("link", { name: "J2" })).toHaveAttribute("aria-current", "page");
    expect(within(nav).getByRole("link", { name: "J1" })).toHaveAttribute("href", "/j1");
    expect(within(nav).getByRole("link", { name: "J3" })).toHaveAttribute("href", "/j3");
  });

  it("生成済みのカテゴリ以外は描画しない（dynamicParams = false）", async () => {
    const mod = await import("@/app/[category]/page");
    expect(mod.dynamicParams).toBe(false);
    expect(mod.generateStaticParams()).toEqual([{ category: "j1" }, { category: "j2" }, { category: "j3" }]);
  });

  it("存在しないカテゴリは 404", async () => {
    await expect(CategoryPage(params("j4"))).rejects.toThrow("NOT_FOUND");
  });
});
