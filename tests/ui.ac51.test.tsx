import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CategoryView } from "@/components/CategoryView";
import { CompareSidebarLayout } from "@/components/CompareSidebarLayout";
import { LAST_CATEGORY_KEY, parseLastCategory, sectionHref } from "@/lib/lastCategory";
import { NARROW_QUERY } from "@/lib/media";
import { setSidebarCollapsed, SIDEBAR_KEY } from "@/lib/sidebar";
import type { SeasonData } from "@/lib/types";
import { lastQueryKey } from "@/lib/viewState";
import { seasonFor } from "./uiFixture";

/** 2025 年 J2：未実施・延期の試合を除いて、次節が無いシーズンにする */
const j2of2025: SeasonData = (() => {
  const base = seasonFor("j2");
  return { ...base, season: "2025", matches: base.matches.filter((m) => m.status === "finished") };
})();

/** matchMedia が、狭い画面（760px 未満）かどうかを narrow のとおりに答えるようにする */
function screenWidth(narrow: boolean) {
  vi.stubGlobal(
    "matchMedia",
    vi.fn((query: string) => ({
      matches: narrow && query === NARROW_QUERY,
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })),
  );
}

const sidebar = () => screen.getByRole("navigation", { name: "画面の内容" });
const sectionLinks = () => within(screen.getByRole("list", { name: "表示する内容" })).getAllByRole("link");
const compareLink = () => screen.getByRole("link", { name: "データを比較" });
const toggle = () => screen.getByRole("button", { name: /^メニューを(表示|隠す)$/ });
const openCompare = () =>
  render(
    <CompareSidebarLayout>
      <p>比較の中身</p>
    </CompareSidebarLayout>,
  );

beforeEach(() => {
  window.localStorage.clear();
  window.sessionStorage.clear();
  screenWidth(false);
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  setSidebarCollapsed(false);
  window.localStorage.clear();
});

// AC51：比較ページのサイドバー
describe("AC51 比較ページのサイドバー", () => {
  it("画面 1（2025 年 J2）を開いたあとは、その画面 1 の出せるセクションへのリンクと「データを比較」が並ぶ", () => {
    window.history.replaceState(null, "", "/seasons/2025/j2?view=rank&section=standings");
    render(<CategoryView data={j2of2025} />);
    // 画面 1 は、開いているシーズン・カテゴリと出せるセクションを覚える
    expect(JSON.parse(window.sessionStorage.getItem(LAST_CATEGORY_KEY)!)).toEqual({
      season: "2025",
      category: "j2",
      sections: ["chart", "standings", "results", "scatter"],
    });
    expect(window.sessionStorage.getItem(lastQueryKey("j2", "2025"))).toBe("?view=rank&section=standings");
    cleanup();

    openCompare();
    const links = sectionLinks();
    // 次節が無いシーズンなので「次節」は出ない
    expect(links.map((a) => a.textContent)).toEqual(["推移グラフ", "順位表", "試合結果", "攻撃と守備"]);
    const href = (name: string) => links.find((a) => a.textContent === name)!.getAttribute("href");
    expect(href("順位表")).toBe("/seasons/2025/j2?view=rank&section=standings");
    expect(href("推移グラフ")).toBe("/seasons/2025/j2?view=rank");
    expect(href("試合結果")).toBe("/seasons/2025/j2?view=rank&section=results");
    expect(href("攻撃と守備")).toBe("/seasons/2025/j2?view=rank&section=scatter");
  });

  it("セクション名はタブではなくリンクで、「データを比較」が今いるページになる。中身はサイドバーの右に出る", () => {
    openCompare();
    expect(within(sidebar()).queryAllByRole("tab")).toHaveLength(0);
    expect(within(sidebar()).queryByRole("tablist")).toBeNull();
    expect(compareLink()).toHaveAttribute("aria-current", "page");
    expect(compareLink()).toHaveAttribute("href", "/compare");
    for (const a of sectionLinks()) expect(a).not.toHaveAttribute("aria-current");
    const layout = screen.getByText("比較の中身").closest(".section-layout")!;
    expect(layout).toContainElement(sidebar());
  });

  it("画面 1 を覚えていない・壊れているときは /j1 を土台に 5 つすべてが出る", () => {
    openCompare();
    expect(sectionLinks().map((a) => [a.textContent, a.getAttribute("href")])).toEqual([
      ["推移グラフ", "/j1"],
      ["順位表", "/j1?section=standings"],
      ["試合結果", "/j1?section=results"],
      ["次節", "/j1?section=next"],
      ["攻撃と守備", "/j1?section=scatter"],
    ]);
    cleanup();

    window.sessionStorage.setItem(LAST_CATEGORY_KEY, "{壊れた");
    openCompare();
    expect(sectionLinks()[1]).toHaveAttribute("href", "/j1?section=standings");
    expect(sectionLinks()).toHaveLength(5);
  });

  it("開閉ボタンで畳むと jrank:sidebar が collapsed になり、画面 1 と共有される", () => {
    openCompare();
    expect(toggle()).toHaveAttribute("aria-expanded", "true");
    fireEvent.click(toggle());
    expect(toggle()).toHaveAttribute("aria-expanded", "false");
    expect(window.localStorage.getItem(SIDEBAR_KEY)).toBe("collapsed");
    expect(screen.getByText("比較の中身").closest(".section-layout")).toHaveAttribute("data-collapsed", "true");
    cleanup();

    // 畳んだ状態は画面 1 でも同じ
    window.history.replaceState(null, "", "/j1");
    render(<CategoryView data={seasonFor("j1")} />);
    expect(toggle()).toHaveAttribute("aria-expanded", "false");
  });

  it("狭い画面ではドロワーが閉じた状態で開き、開くと「データを比較」にフォーカスし、Tab / Shift+Tab で中のリンクだけを回る", () => {
    screenWidth(true);
    window.localStorage.setItem(SIDEBAR_KEY, "expanded");
    openCompare();
    expect(toggle()).toHaveAttribute("aria-expanded", "false");
    fireEvent.click(toggle());
    expect(toggle()).toHaveAttribute("aria-expanded", "true");
    expect(compareLink()).toHaveFocus();

    const links = sectionLinks();
    // データを比較（最後）→ 先頭へ戻る
    expect(fireEvent.keyDown(compareLink(), { key: "Tab" })).toBe(false);
    expect(links[0]).toHaveFocus();
    expect(fireEvent.keyDown(links[0], { key: "Tab" })).toBe(false);
    expect(links[1]).toHaveFocus();
    // Shift+Tab で戻る。先頭からはデータを比較へ
    fireEvent.keyDown(links[1], { key: "Tab", shiftKey: true });
    expect(links[0]).toHaveFocus();
    fireEvent.keyDown(links[0], { key: "Tab", shiftKey: true });
    expect(compareLink()).toHaveFocus();

    // Esc で閉じる
    fireEvent.keyDown(document, { key: "Escape" });
    expect(toggle()).toHaveAttribute("aria-expanded", "false");
  });
});

describe("AC51 覚えた画面 1 の読み方とリンク先", () => {
  it("形が違う・知らないシーズンやカテゴリは無いものとして扱い、知らないセクションは捨てて順をそろえる", () => {
    expect(parseLastCategory(null)).toBeNull();
    expect(parseLastCategory("[]")).toBeNull();
    expect(parseLastCategory('{"season":"1999","category":"j1","sections":[]}')).toBeNull();
    expect(parseLastCategory('{"season":"2020","category":"j3","sections":[]}')).toBeNull();
    expect(parseLastCategory('{"season":"2025","category":"j2"}')).toBeNull();
    expect(parseLastCategory('{"season":"2025","category":"j2","sections":["scatter","bogus","standings"]}')).toEqual({
      season: "2025",
      category: "j2",
      sections: ["chart", "standings", "scatter"],
    });
  });

  it("section だけを差し替え、ほかのクエリ（clubs のカンマを含む）と順は保つ", () => {
    const last = { season: "2026-2027", category: "j1" as const, sections: [] };
    const query = "?view=rank&clubs=aa,bb&section=standings&table=home";
    expect(sectionHref(last, query, "results")).toBe("/j1?view=rank&clubs=aa,bb&table=home&section=results");
    expect(sectionHref(last, query, "chart")).toBe("/j1?view=rank&clubs=aa,bb&table=home");
    expect(sectionHref(last, "", "chart")).toBe("/j1");
  });
});
