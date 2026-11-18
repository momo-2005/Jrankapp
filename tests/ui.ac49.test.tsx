import { readFileSync } from "node:fs";
import path from "node:path";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import RootLayout from "@/app/layout";
import { CategoryView } from "@/components/CategoryView";
import { NARROW_QUERY } from "@/lib/media";
import { setSidebarCollapsed } from "@/lib/sidebar";
import { seasonFor } from "./uiFixture";

const data = seasonFor("j1");
const nav = (container: HTMLElement) => container.querySelector(".section-nav")!;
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
  setSidebarCollapsed(false);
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

  it("タブと同じ開閉の箱（.section-tabs）の中にあり、畳むとタブと一緒に隠れる CSS になっている", () => {
    screenWidth(false);
    const { container } = render(<CategoryView data={data} />);
    const box = container.querySelector(".section-tabs")!;
    expect(box).toContainElement(compareLink());
    expect(box).toContainElement(screen.getByRole("tablist", { name: "表示する内容" }));

    fireEvent.click(toggle());
    expect(nav(container)).toHaveAttribute("data-open", "false");
    const css = readFileSync(path.join(process.cwd(), "app/globals.css"), "utf8");
    expect(css).toMatch(/\.section-nav\[data-open="false"\] \.section-tabs\s*\{\s*display:\s*none;/);
  });

  it("狭い画面のドロワーでは、Tab キーで選んでいるタブと「データを比較」を行き来し、背面に抜けない", () => {
    screenWidth(true);
    render(<CategoryView data={data} />);
    fireEvent.click(toggle());
    const tab = screen.getByRole("tab", { name: "推移グラフ" });
    expect(tab).toHaveFocus();

    expect(fireEvent.keyDown(tab, { key: "Tab" })).toBe(false); // preventDefault された
    expect(compareLink()).toHaveFocus();
    expect(fireEvent.keyDown(compareLink(), { key: "Tab" })).toBe(false);
    expect(tab).toHaveFocus();
    // Shift+Tab でも同じく行き来する
    expect(fireEvent.keyDown(tab, { key: "Tab", shiftKey: true })).toBe(false);
    expect(compareLink()).toHaveFocus();
    expect(fireEvent.keyDown(compareLink(), { key: "Tab", shiftKey: true })).toBe(false);
    expect(tab).toHaveFocus();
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
