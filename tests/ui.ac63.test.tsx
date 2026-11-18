import { cleanup, render, screen, within } from "@testing-library/react";
import type { ReactElement } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CategoryView } from "@/components/CategoryView";
import { ClubPageBody } from "@/components/ClubPageBody";
import { CompareSidebarLayout } from "@/components/CompareSidebarLayout";
import { ResultsPageBody } from "@/components/ResultsPageBody";
import type { SeasonData } from "@/lib/types";
import { lastQueryKey } from "@/lib/viewState";
import { seasonFor } from "./uiFixture";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  usePathname: () => "/j1",
}));

const j1 = seasonFor("j1");
const j2 = seasonFor("j2");
const past2025j2: SeasonData = { ...j2, season: "2025" };

const sidebar = () => screen.getByRole("navigation", { name: "サイトのメニュー" });
const categoryLink = (name: string) =>
  within(within(sidebar()).getByRole("list", { name: "カテゴリ" })).getByRole("link", { name });

const pages: [string, () => ReactElement][] = [
  ["画面 1", () => <CategoryView data={j1} />],
  ["画面 3", () => <ClubPageBody data={j1} club={j1.clubs[0]} />],
  [
    "画面 4",
    () => (
      <CompareSidebarLayout>
        <p>比較</p>
      </CompareSidebarLayout>
    ),
  ],
  ["画面 5", () => <ResultsPageBody data={j1} />],
];

beforeEach(() => {
  window.localStorage.clear();
  window.sessionStorage.clear();
  window.history.replaceState(null, "", "/j1");
});

afterEach(() => {
  window.localStorage.clear();
  window.sessionStorage.clear();
});

describe("AC63 全画面のサイドバー", () => {
  it.each(pages)("%s：上から 検索窓・J1〜J3・セクション・データを比較 が並び、開閉ボタンは無い", (_name, page) => {
    // 畳んだ状態を覚えていても表示される
    window.localStorage.setItem("jrank:sidebar", "collapsed");
    render(page());
    const nav = sidebar();
    const search = within(nav).getByRole("combobox", { name: "クラブを検索" });
    const categories = within(nav).getByRole("list", { name: "カテゴリ" });
    const sectionGroup = within(nav).queryByRole("tablist", { name: "表示する内容" }) ??
      within(nav).getByRole("list", { name: "表示する内容" });
    const compare = within(nav).getByRole("link", { name: "データを比較" });
    const order = [search, categories, sectionGroup, compare];
    for (let i = 0; i + 1 < order.length; i++) {
      expect(order[i].compareDocumentPosition(order[i + 1]) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    }
    expect(within(categories).getAllByRole("link").map((a) => [a.querySelector("span")!.textContent, a.getAttribute("href")])).toEqual([
      ["J1", "/j1"],
      ["J2", "/j2"],
      ["J3", "/j3"],
    ]);
    expect(screen.queryByRole("button", { name: /^メニューを(表示|隠す)$/ })).toBeNull();
    // 本文はサイドバーの右（同じ入れ物の中の、サイドバーの後ろ）
    const layout = nav.closest(".site-layout")!;
    expect(layout.querySelector(".site-content")).not.toBeNull();
  });

  it("各項目にアイコン（aria-hidden）と文字がある", () => {
    render(<CategoryView data={j1} />);
    const items = sidebar().querySelectorAll(".nav-item");
    expect(items.length).toBeGreaterThan(0);
    for (const item of items) {
      expect(item.querySelector("svg.nav-icon")).toHaveAttribute("aria-hidden", "true");
      expect(item.textContent!.trim()).not.toBe("");
    }
    expect(sidebar().querySelector(".club-search svg")).toHaveAttribute("aria-hidden", "true");
  });

  it("画面 1 ではセクションがタブ、ほかの画面ではリンク", () => {
    render(<CategoryView data={j1} />);
    expect(within(sidebar()).getAllByRole("tab").length).toBeGreaterThan(0);
    cleanup();
    render(<ResultsPageBody data={j1} />);
    expect(within(sidebar()).queryAllByRole("tab")).toHaveLength(0);
    expect(within(within(sidebar()).getByRole("list", { name: "表示する内容" })).getAllByRole("link").length).toBeGreaterThan(0);
  });

  it("現行シーズンの /j2/clubs/{clubId} では「J2」に aria-current、過去シーズンの画面 3 ではどれにも付かない", () => {
    render(<ClubPageBody data={j2} club={j2.clubs[0]} />);
    expect(categoryLink("J2")).toHaveAttribute("aria-current", "page");
    expect(categoryLink("J1")).not.toHaveAttribute("aria-current");
    cleanup();
    render(<ClubPageBody data={past2025j2} club={past2025j2.clubs[0]} />);
    for (const name of ["J1", "J2", "J3"]) expect(categoryLink(name)).not.toHaveAttribute("aria-current");
  });

  it("過去シーズンの画面 3 のセクションは、そのシーズン・カテゴリの画面 1 へのリンク（最後のクエリを土台に section だけ差し替え）", () => {
    window.sessionStorage.setItem(lastQueryKey("j2", "2025"), "?view=rank");
    render(<ClubPageBody data={past2025j2} club={past2025j2.clubs[0]} />);
    const group = within(sidebar()).getByRole("list", { name: "表示する内容" });
    expect(within(group).getByRole("link", { name: "順位表" })).toHaveAttribute(
      "href",
      "/seasons/2025/j2?view=rank&section=standings",
    );
    expect(within(group).getByRole("link", { name: "推移グラフ" })).toHaveAttribute("href", "/seasons/2025/j2?view=rank");
  });

  it("画面 4 では「データを比較」に aria-current、カテゴリには付かない", () => {
    render(
      <CompareSidebarLayout>
        <p>比較</p>
      </CompareSidebarLayout>,
    );
    expect(within(sidebar()).getByRole("link", { name: "データを比較" })).toHaveAttribute("aria-current", "page");
    for (const name of ["J1", "J2", "J3"]) expect(categoryLink(name)).not.toHaveAttribute("aria-current");
  });
});
