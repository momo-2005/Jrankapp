import { readFileSync } from "node:fs";
import path from "node:path";
import { render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CategoryPageBody } from "@/components/CategoryPageBody";
import { ClubPageBody } from "@/components/ClubPageBody";
import { CompareSidebarLayout } from "@/components/CompareSidebarLayout";
import { ResultsPageBody } from "@/components/ResultsPageBody";
import { seasonSwitchPath } from "@/components/SeasonSelect";
import { LAST_CATEGORY_KEY } from "@/lib/lastCategory";
import type { SeasonData } from "@/lib/types";
import { seasonFor } from "./uiFixture";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  usePathname: () => "/j1",
}));

const j1 = seasonFor("j1");
const past2025j2: SeasonData = { ...seasonFor("j2"), season: "2025" };

const sidebar = () => screen.getByRole("navigation", { name: "サイトのメニュー" });
const resultsLink = () => within(sidebar()).getByRole("link", { name: "対戦表" });
const compareLink = () => within(sidebar()).getByRole("link", { name: "データを比較" });
const openCompare = () =>
  render(
    <CompareSidebarLayout>
      <p>比較</p>
    </CompareSidebarLayout>,
  );

beforeEach(() => {
  window.sessionStorage.clear();
  window.history.replaceState(null, "", "/j1");
});

afterEach(() => {
  window.sessionStorage.clear();
});

// AC65：サイドバーの対戦表とカテゴリタブ（spec 4 章「全画面共通：サイドバー」・画面 5）
describe("AC65 サイドバーの対戦表", () => {
  it("セクションの段の下、「データを比較」の上に「対戦表」のリンク（タブではない・アイコンは aria-hidden）がある", () => {
    render(<CategoryPageBody data={past2025j2} />);
    const tablist = within(sidebar()).getByRole("tablist", { name: "表示する内容" });
    const link = resultsLink();
    expect(link).not.toHaveAttribute("role", "tab");
    expect(tablist).not.toContainElement(link);
    expect(tablist.compareDocumentPosition(link) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(link.compareDocumentPosition(compareLink()) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(link.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
  });

  it("画面 1・画面 3 では、そのページのシーズン・カテゴリの画面 5 を指す", () => {
    const { unmount } = render(<CategoryPageBody data={past2025j2} />);
    expect(resultsLink()).toHaveAttribute("href", "/seasons/2025/j2/results");
    expect(resultsLink()).not.toHaveAttribute("aria-current");
    unmount();
    render(<ClubPageBody data={past2025j2} club={past2025j2.clubs[0]} />);
    expect(resultsLink()).toHaveAttribute("href", "/seasons/2025/j2/results");
  });

  it("画面 5 では今のページを指して aria-current=page（データを比較には付かない）", () => {
    render(<ResultsPageBody data={j1} />);
    expect(resultsLink()).toHaveAttribute("href", "/j1/results");
    expect(resultsLink()).toHaveAttribute("aria-current", "page");
    expect(compareLink()).not.toHaveAttribute("aria-current");
  });

  it("画面 4 では jrank:last-category の画面 5、無い・壊れているときは /j1/results", () => {
    window.sessionStorage.setItem(
      LAST_CATEGORY_KEY,
      JSON.stringify({ season: "2025", category: "j2", sections: ["chart", "standings"] }),
    );
    const { unmount } = openCompare();
    expect(resultsLink()).toHaveAttribute("href", "/seasons/2025/j2/results");
    expect(resultsLink()).not.toHaveAttribute("aria-current");
    unmount();

    window.sessionStorage.setItem(LAST_CATEGORY_KEY, "{壊れた");
    const broken = openCompare();
    expect(resultsLink()).toHaveAttribute("href", "/j1/results");
    broken.unmount();

    window.sessionStorage.clear();
    openCompare();
    expect(resultsLink()).toHaveAttribute("href", "/j1/results");
  });

  it("セクションの段と「対戦表」の段の間には区切り線が無い（線は検索窓とセクションの間だけ）", () => {
    render(<CategoryPageBody data={past2025j2} />);
    const tablist = within(sidebar()).getByRole("tablist", { name: "表示する内容" });
    // 対戦表の段は、セクションの段のすぐ後ろの nav-group
    expect(tablist.nextElementSibling).toBe(resultsLink().closest(".nav-group"));
    // 画面 3（セクションがリンクの ul）でも同じ並び
    const { unmount } = render(<ClubPageBody data={past2025j2} club={past2025j2.clubs[0]} />);
    const navs = screen.getAllByRole("navigation", { name: "サイトのメニュー" });
    const list = within(navs[1]).getByRole("list", { name: "表示する内容" });
    expect(list.nextElementSibling).toBe(within(navs[1]).getByRole("link", { name: "対戦表" }).closest(".nav-group"));
    unmount();
    const css = readFileSync(path.join(process.cwd(), "app/globals.css"), "utf8");
    expect(css).toMatch(/\.nav-group\s*\{[^}]*border-top:\s*1px solid var\(--border\);/);
    expect(css).toMatch(/\.nav-group \+ \.nav-group\s*\{[^}]*border-top:\s*0;/);
  });

  it("画面 1 の本文には「対戦表」のリンクが無い（サイドバーの 1 つだけ）", () => {
    render(<CategoryPageBody data={past2025j2} />);
    expect(screen.getAllByRole("link", { name: "対戦表" })).toEqual([resultsLink()]);
  });
});

describe("AC65 画面 5 のシーズン選択とカテゴリタブ", () => {
  it("/seasons/2025/j2/results：見出しの右にシーズン選択（2025）、その下にカテゴリタブ。各タブは同じシーズンの画面 5 を指し、J2 が今のページ", () => {
    render(<ResultsPageBody data={past2025j2} />);
    const heading = screen.getByRole("heading", { level: 1 });
    expect(heading).toHaveTextContent("J2 2025 対戦表");
    const select = screen.getByRole("combobox", { name: "シーズン" });
    expect(select).toHaveValue("2025");
    expect(heading.compareDocumentPosition(select) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();

    const tabs = screen.getByRole("navigation", { name: "カテゴリ" });
    expect(select.compareDocumentPosition(tabs) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(within(tabs).getByRole("link", { name: "J1" })).toHaveAttribute("href", "/seasons/2025/j1/results");
    expect(within(tabs).getByRole("link", { name: "J2" })).toHaveAttribute("href", "/seasons/2025/j2/results");
    expect(within(tabs).getByRole("link", { name: "J3" })).toHaveAttribute("href", "/seasons/2025/j3/results");
    expect(within(tabs).getByRole("link", { name: "J2" })).toHaveAttribute("aria-current", "page");
    expect(within(tabs).getByRole("link", { name: "J1" })).not.toHaveAttribute("aria-current");
  });

  it("/j1/results のカテゴリタブの J2 は /j2/results", () => {
    render(<ResultsPageBody data={j1} />);
    const tabs = screen.getByRole("navigation", { name: "カテゴリ" });
    expect(within(tabs).getByRole("link", { name: "J2" })).toHaveAttribute("href", "/j2/results");
    expect(within(tabs).getByRole("link", { name: "J1" })).toHaveAttribute("aria-current", "page");
  });

  it("シーズン選択の移り先は画面 5。そのシーズンに今のカテゴリが無ければ J1", () => {
    expect(seasonSwitchPath("2020", "j2", "results")).toBe("/seasons/2020/j2/results");
    expect(seasonSwitchPath("2020", "j3", "results")).toBe("/seasons/2020/j1/results");
    expect(seasonSwitchPath("2026-2027", "j3", "results")).toBe("/j3/results");
    // 画面 1 のシーズン選択は今までどおり画面 1 へ
    expect(seasonSwitchPath("2020", "j3")).toBe("/seasons/2020/j1");
  });
});
