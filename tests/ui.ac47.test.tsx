import { readFileSync } from "node:fs";
import path from "node:path";
import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CategoryView } from "@/components/CategoryView";
import { NARROW_QUERY } from "@/lib/media";
import { setSidebarCollapsed, SIDEBAR_KEY } from "@/lib/sidebar";
import { seasonFor } from "./uiFixture";

const data = seasonFor("j1");
const toggle = () => screen.getByRole("button", { name: /^メニューを(表示|隠す)$/ });
const nav = (container: HTMLElement) => container.querySelector(".section-nav")!;

/** matchMedia を、狭い画面（760px 未満）として答えるようにする */
function narrowScreen() {
  vi.stubGlobal(
    "matchMedia",
    vi.fn((query: string) => ({
      matches: query === NARROW_QUERY,
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })),
  );
}

beforeEach(() => {
  window.localStorage.clear();
  window.history.replaceState(null, "", "/j1");
  narrowScreen();
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  setSidebarCollapsed(false);
  window.localStorage.clear();
});

// AC47：狭い画面のセクションのドロワー
describe("AC47 狭い画面のセクションのドロワー", () => {
  it("閉じた状態で開く（jrank:sidebar が expanded でも）", () => {
    window.localStorage.setItem(SIDEBAR_KEY, "expanded");
    const { container } = render(<CategoryView data={data} />);
    expect(toggle()).toHaveAttribute("aria-expanded", "false");
    expect(toggle()).toHaveAccessibleName("メニューを表示");
    expect(nav(container)).toHaveAttribute("data-open", "false");
  });

  it("ボタンで開くと選んでいるタブにフォーカスが移り、タブを選ぶと閉じる", () => {
    const { container } = render(<CategoryView data={data} />);
    fireEvent.click(toggle());
    expect(toggle()).toHaveAttribute("aria-expanded", "true");
    expect(toggle()).toHaveAccessibleName("メニューを隠す");
    expect(nav(container)).toHaveAttribute("data-open", "true");
    expect(screen.getByRole("tab", { name: "推移グラフ" })).toHaveFocus();

    fireEvent.click(screen.getByRole("tab", { name: "順位表" }));
    expect(window.location.search).toBe("?section=standings");
    expect(toggle()).toHaveAttribute("aria-expanded", "false");
    // 選んだタブは隠れるので、フォーカスはボタンへ戻る
    expect(toggle()).toHaveFocus();
  });

  it("開いている間は Tab キーで背面の本文へ抜けない", () => {
    render(<CategoryView data={data} />);
    fireEvent.click(toggle());
    const tab = screen.getByRole("tab", { name: "推移グラフ" });
    expect(fireEvent.keyDown(tab, { key: "Tab" })).toBe(false); // preventDefault された
    expect(toggle()).toHaveAttribute("aria-expanded", "true");
  });

  it("フォーカスがドロワーの外にあっても Esc で閉じる", () => {
    render(<CategoryView data={data} />);
    fireEvent.click(toggle());
    fireEvent.keyDown(document.body, { key: "Escape" });
    expect(toggle()).toHaveAttribute("aria-expanded", "false");
    expect(toggle()).toHaveFocus();
  });

  it("ドロワーの表示は data-drawer で切り替え、狭い画面の CSS では data-drawer が true のときだけタブの列を出す", () => {
    const { container } = render(<CategoryView data={data} />);
    expect(nav(container)).toHaveAttribute("data-drawer", "false");
    fireEvent.click(toggle());
    expect(nav(container)).toHaveAttribute("data-drawer", "true");

    const css = readFileSync(path.join(process.cwd(), "app/globals.css"), "utf8");
    const narrow = css.slice(css.indexOf("@media (max-width: 759px)"));
    expect(narrow).toMatch(/\.section-nav \.section-tabs\s*\{\s*display:\s*none;/);
    expect(narrow).toMatch(/\.section-nav\[data-drawer="true"\] \.section-tabs\s*\{\s*display:\s*flex;/);
    // sticky がページ全体で効くよう、狭い画面ではグリッドにしない
    expect(narrow).toMatch(/\.section-layout,\s*\.section-layout\[data-collapsed="true"\]\s*\{\s*display:\s*block;/);
  });

  it("矢印キーでは閉じずに切り替わる", () => {
    render(<CategoryView data={data} />);
    fireEvent.click(toggle());
    fireEvent.keyDown(screen.getByRole("tablist", { name: "表示する内容" }), { key: "ArrowDown" });
    expect(screen.getByRole("tab", { name: "順位表" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("tab", { name: "順位表" })).toHaveFocus();
    expect(toggle()).toHaveAttribute("aria-expanded", "true");
  });

  it("ドロワーの外を押すと閉じる", () => {
    const { container } = render(<CategoryView data={data} />);
    fireEvent.click(toggle());
    fireEvent.click(container.querySelector(".section-backdrop")!);
    expect(toggle()).toHaveAttribute("aria-expanded", "false");
    expect(container.querySelector(".section-backdrop")).toBeNull();
  });

  it("Esc で閉じて、ボタンにフォーカスが戻る", () => {
    render(<CategoryView data={data} />);
    fireEvent.click(toggle());
    fireEvent.keyDown(screen.getByRole("tab", { name: "推移グラフ" }), { key: "Escape" });
    expect(toggle()).toHaveAttribute("aria-expanded", "false");
    expect(toggle()).toHaveFocus();
  });

  it("狭い画面での開閉は jrank:sidebar を書き換えない", () => {
    render(<CategoryView data={data} />);
    fireEvent.click(toggle());
    fireEvent.click(toggle());
    expect(window.localStorage.getItem(SIDEBAR_KEY)).toBeNull();
  });

  it("広い画面では AC44 のとおり（開いた状態で、押すと畳んで覚える）", () => {
    vi.unstubAllGlobals();
    const { container } = render(<CategoryView data={data} />);
    expect(toggle()).toHaveAttribute("aria-expanded", "true");
    expect(container.querySelector(".section-backdrop")).toBeNull();
    fireEvent.click(toggle());
    expect(toggle()).toHaveAttribute("aria-expanded", "false");
    expect(window.localStorage.getItem(SIDEBAR_KEY)).toBe("collapsed");
  });
});
