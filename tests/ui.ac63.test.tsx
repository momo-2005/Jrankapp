import { readFileSync } from "node:fs";
import path from "node:path";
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
  it.each(pages)("%s：上から 検索窓・日程・結果・セクション・対戦表・データを比較 が並び、J1〜J3 のリンクと開閉ボタンは無い", (_name, page) => {
    // 畳んだ状態を覚えていても表示される
    window.localStorage.setItem("jrank:sidebar", "collapsed");
    render(page());
    const nav = sidebar();
    const search = within(nav).getByRole("combobox", { name: "クラブを検索" });
    const sectionGroup = within(nav).queryByRole("tablist", { name: "表示する内容" }) ??
      within(nav).getByRole("list", { name: "表示する内容" });
    const compare = within(nav).getByRole("link", { name: "データを比較" });
    const results = within(nav).getByRole("link", { name: "対戦表" });
    const home = within(nav).getByRole("link", { name: "日程・結果" });
    expect(home).toHaveAttribute("href", "/");
    expect(home).not.toHaveAttribute("aria-current");
    // 「日程・結果」はセクションの段の外（その上）
    expect(sectionGroup).not.toContainElement(home);
    const order = [search, home, sectionGroup, results, compare];
    for (let i = 0; i + 1 < order.length; i++) {
      expect(order[i].compareDocumentPosition(order[i + 1]) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    }
    // カテゴリの切り替えは画面 1 のカテゴリタブだけ（サイドバーには置かない）
    expect(within(nav).queryByRole("list", { name: "カテゴリ" })).toBeNull();
    for (const name of ["J1", "J2", "J3"]) expect(within(nav).queryByRole("link", { name })).toBeNull();
    expect(screen.queryByRole("button", { name: /^メニューを(表示|隠す)$/ })).toBeNull();
    // 本文はサイドバーの右（同じ入れ物の中の、サイドバーの後ろ）
    const layout = nav.closest(".site-layout")!;
    expect(layout.querySelector(".site-content")).not.toBeNull();
  });

  it("区切り線は「日程・結果」とセクションの間だけに引く（globals.css）", () => {
    const css = readFileSync(path.join(process.cwd(), "app/globals.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
    const rule = (selector: string) =>
      [...css.matchAll(/([^{}]+)\{([^}]*)\}/g)]
        .filter((m) => m[1].trim() === selector)
        .map((m) => m[2])
        .join("\n");
    expect(rule(".nav-group.nav-home")).toMatch(/border-top:\s*0;/);
    expect(rule(".nav-group.nav-home + .nav-group")).toMatch(/border-top:\s*1px solid var\(--border\);/);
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

  it("画面 4 では「データを比較」に aria-current", () => {
    render(
      <CompareSidebarLayout>
        <p>比較</p>
      </CompareSidebarLayout>,
    );
    expect(within(sidebar()).getByRole("link", { name: "データを比較" })).toHaveAttribute("aria-current", "page");
  });
});
