import { fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CategoryTabs } from "@/components/CategoryTabs";
import { carriedQuery } from "@/lib/viewState";
import { FIXTURES } from "./uiFixture";

vi.mock("next/navigation", () => ({
  redirect: vi.fn(),
  notFound: vi.fn(() => {
    throw new Error("NOT_FOUND");
  }),
}));

vi.mock("@/lib/data", () => ({
  isCategory: (v: string) => v === "j1" || v === "j2" || v === "j3",
  getSeason: (c: "j1" | "j2" | "j3") => FIXTURES[c],
  // 散布図の「前季と比べる」（AC96）の前季のデータ。このテストでは前季なし
  getAnySeason: () => undefined,
  findClub: (d: { clubs: { clubId: string }[] }, id: string) => d.clubs.find((c) => c.clubId === id),
}));

const { default: CategoryPage } = await import("@/app/[category]/page");

const params = (category: string) => ({ params: Promise.resolve({ category }) }) as never;
const tabHref = (name: string) =>
  within(screen.getByRole("navigation", { name: "カテゴリ" })).getByRole("link", { name }).getAttribute("href");

afterEach(() => {
  window.history.replaceState(null, "", "/");
});

// AC73：カテゴリを切り替えても表示の設定が残る
describe("AC73 カテゴリを切り替えても表示の設定が残る", () => {
  it("引き継ぐのは view・table・section だけ（clubs・focus は付かない）", () => {
    expect(carriedQuery("?view=rank&clubs=a,b&focus=a&table=home&section=standings")).toBe(
      "?view=rank&table=home&section=standings",
    );
    expect(carriedQuery("")).toBe("");
    // 省略時と同じ値・知らない値は書かない
    expect(carriedQuery("?view=points&table=all&section=chart")).toBe("");
    expect(carriedQuery("?section=foo&view=bar&table=baz")).toBe("");
  });

  it("/j1?view=rank&…&section=standings の画面 1 で、J2 のリンク先が /j2?view=rank&table=home&section=standings", async () => {
    window.history.replaceState(null, "", "/j1?view=rank&clubs=j1aa,j1bb&focus=j1aa&table=home&section=standings");
    render(await CategoryPage(params("j1")));
    expect(tabHref("J2")).toBe("/j2?view=rank&table=home&section=standings");
    expect(tabHref("J3")).toBe("/j3?view=rank&table=home&section=standings");
  });

  it("何も設定していない /j1 では /j2", async () => {
    window.history.replaceState(null, "", "/j1");
    render(await CategoryPage(params("j1")));
    expect(tabHref("J2")).toBe("/j2");
  });

  it("画面上でセクションを「順位表」に切り替えると、その場で J2 のリンク先に section=standings が付く", async () => {
    window.history.replaceState(null, "", "/j1");
    render(await CategoryPage(params("j1")));
    fireEvent.click(screen.getByRole("tab", { name: "順位表" }));
    expect(window.location.search).toBe("?section=standings");
    expect(tabHref("J2")).toBe("/j2?section=standings");
  });

  it("過去シーズン /seasons/2025/j1?section=scatter では J2 のリンク先が /seasons/2025/j2?section=scatter", () => {
    window.history.replaceState(null, "", "/seasons/2025/j1?section=scatter");
    render(<CategoryTabs current="j1" season="2025" />);
    expect(tabHref("J2")).toBe("/seasons/2025/j2?section=scatter");
  });

  it("画面 5 のカテゴリタブは今までどおりクエリなしの画面 5 を指す", () => {
    window.history.replaceState(null, "", "/j1/results?section=standings");
    render(<CategoryTabs current="j1" page="results" />);
    expect(tabHref("J2")).toBe("/j2/results");
  });
});
