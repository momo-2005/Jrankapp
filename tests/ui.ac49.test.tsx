import { fireEvent, render, screen, within } from "@testing-library/react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import RootLayout from "@/app/layout";
import { CategoryView } from "@/components/CategoryView";
import { NARROW_QUERY } from "@/lib/media";
import { seasonFor } from "./uiFixture";

const data = seasonFor("j1");
const nav = (container: HTMLElement) => container.querySelector(".site-sidebar")!;
const compareLink = () => screen.getByRole("link", { name: "データを比較" });
const toggle = () => screen.getByRole("button", { name: /^メニューを(表示|隠す)$/ });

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

beforeEach(() => {
  window.localStorage.clear();
  window.history.replaceState(null, "", "/j1");
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  window.localStorage.clear();
});

/** AC49：サイドバーの比較への入口（spec 4 章「画面 1：セクションタブ」） */
describe("AC49 サイドバーの比較への入口", () => {
  it("サイドバーのタブの下に「データを比較」があり /compare を指す。タブではなく tablist の外にある", () => {
    screenWidth(false);
    const { container } = render(<CategoryView data={data} />);
    const link = compareLink();
    expect(link).toHaveAttribute("href", "/compare");
    expect(link).not.toHaveAttribute("role", "tab");
    expect(nav(container)).toContainElement(link);

    const tablist = screen.getByRole("tablist", { name: "表示する内容" });
    expect(tablist).not.toContainElement(link);
    expect(within(tablist).queryByText("データを比較")).toBeNull();
    // タブの列の下（後ろ）に並ぶ
    expect(tablist.compareDocumentPosition(link) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("サイドバー（.site-sidebar-menu）の中で、タブの列の下にある", () => {
    screenWidth(false);
    const { container } = render(<CategoryView data={data} />);
    const box = container.querySelector(".site-sidebar-menu")!;
    expect(box).toContainElement(compareLink());
    const tablist = screen.getByRole("tablist", { name: "表示する内容" });
    expect(box).toContainElement(tablist);
    expect(tablist.compareDocumentPosition(compareLink()) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("狭い画面のドロワーでは、Tab キーがドロワーの中（検索窓・日程・結果・選んでいるタブ・対戦表・カップ戦・データを比較・設定）だけを回り、背面に抜けない", () => {
    screenWidth(true);
    render(<CategoryView data={data} />);
    fireEvent.click(toggle());
    const menu = document.querySelector<HTMLElement>("#site-sidebar-menu")!;
    expect(menu).toHaveFocus();
    const search = screen.getByRole("combobox", { name: "クラブを検索" });
    const order = [
      search,
      screen.getByRole("link", { name: "日程・結果" }),
      screen.getByRole("tab", { name: "推移グラフ" }),
      screen.getByRole("link", { name: "対戦表" }),
      screen.getByRole("link", { name: "カップ戦" }),
      compareLink(),
      screen.getByRole("link", { name: "設定" }),
    ];

    // ドロワーから Tab で先頭（検索窓）へ
    expect(fireEvent.keyDown(menu, { key: "Tab" })).toBe(false);
    expect(search).toHaveFocus();
    // 検索窓から Tab で順に進み、最後（設定）の次は先頭（検索窓）へ戻る
    let at = 0;
    for (let i = 0; i < order.length; i++) {
      expect(fireEvent.keyDown(order[at], { key: "Tab" })).toBe(false); // preventDefault された
      at = (at + 1) % order.length;
      expect(order[at]).toHaveFocus();
    }
    // Shift+Tab で逆に回る
    expect(fireEvent.keyDown(order[at], { key: "Tab", shiftKey: true })).toBe(false);
    expect(order[(at - 1 + order.length) % order.length]).toHaveFocus();
    expect(toggle()).toHaveAttribute("aria-expanded", "true");
  });

  it("広い画面では Tab キーを止めない（ふつうにフォーカスが進む）", () => {
    screenWidth(false);
    render(<CategoryView data={data} />);
    const tab = screen.getByRole("tab", { name: "推移グラフ" });
    expect(fireEvent.keyDown(tab, { key: "Tab" })).toBe(true);
  });

  it("ヘッダーには「データを比較」も「比較」のリンクも無い", () => {
    const html = renderToStaticMarkup(RootLayout({ children: <p>本文</p> } as Parameters<typeof RootLayout>[0]));
    // jest-dom は今の document の要素しか受け付けないので、body に入れて読む
    document.body.innerHTML = html.slice(html.indexOf("<body>") + 6, html.indexOf("</body>"));
    const texts = [...document.body.querySelectorAll(".site-header a")].map((a) => a.textContent?.trim());
    expect(texts).toEqual(["TableTrace"]);
  });
});
