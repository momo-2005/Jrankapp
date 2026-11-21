import { readFileSync } from "node:fs";
import path from "node:path";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CategoryView } from "@/components/CategoryView";
import { PageSidebarLayout } from "@/components/PageSidebarLayout";
import { NARROW_QUERY } from "@/lib/media";
import { seasonFor } from "./uiFixture";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn() }) }));

const SIDEBAR_KEY = "jrank:sidebar";
const data = seasonFor("j1");
const toggle = () => screen.getByRole("button", { name: /^メニューを(表示|隠す)$/ });
const nav = (container: HTMLElement) => container.querySelector(".site-sidebar")!;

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
  window.localStorage.clear();
});

// AC47：狭い画面のドロワー
describe("AC47 狭い画面のドロワー", () => {
  it("閉じた状態で開く（jrank:sidebar が expanded でも）", () => {
    window.localStorage.setItem(SIDEBAR_KEY, "expanded");
    const { container } = render(<CategoryView data={data} />);
    expect(toggle()).toHaveAttribute("aria-expanded", "false");
    expect(toggle()).toHaveAccessibleName("メニューを表示");
    expect(nav(container)).toHaveAttribute("data-drawer", "false");
  });

  it("画面 1：ボタンで開くとドロワーにフォーカスが移り、中に検索窓・日程・結果・セクションのタブ・対戦表・データを比較がある。リンクを押すと閉じる", () => {
    const { container } = render(<CategoryView data={data} />);
    fireEvent.click(toggle());
    expect(toggle()).toHaveAttribute("aria-expanded", "true");
    expect(toggle()).toHaveAccessibleName("メニューを隠す");
    expect(nav(container)).toHaveAttribute("data-drawer", "true");
    const menuEl = container.querySelector<HTMLElement>("#site-sidebar-menu")!;
    expect(menuEl).toHaveFocus();
    expect(screen.getByRole("combobox", { name: "クラブを検索" })).not.toHaveFocus();

    const menu = within(menuEl);
    expect(menu.getByRole("combobox", { name: "クラブを検索" })).toBeInTheDocument();
    expect(menu.getByRole("link", { name: "日程・結果" })).toHaveAttribute("href", "/");
    expect(menu.getAllByRole("tab").map((t) => t.textContent)).toEqual(["推移グラフ", "順位表", "節ごとの試合", "攻撃と守備"]);
    expect(menu.getByRole("link", { name: "対戦表" })).toBeInTheDocument();
    expect(menu.getByRole("link", { name: "データを比較" })).toBeInTheDocument();
    expect(menu.getByRole("link", { name: "設定" })).toHaveAttribute("href", "/settings");

    fireEvent.click(menu.getByRole("link", { name: "対戦表" }));
    expect(toggle()).toHaveAttribute("aria-expanded", "false");
  });

  it("画面 3：ボタンで開くとドロワーにフォーカスが移り、中にセクションのリンクがあり、リンクを押すと閉じる", () => {
    render(
      <PageSidebarLayout season="2026-2027" category="j1" sections={["chart", "standings"]}>
        <p>本文</p>
      </PageSidebarLayout>,
    );
    fireEvent.click(toggle());
    const menuEl = document.querySelector<HTMLElement>("#site-sidebar-menu")!;
    expect(menuEl).toHaveFocus();
    const menu = within(menuEl);
    expect(menu.getByRole("link", { name: "日程・結果" })).toBeInTheDocument();
    expect(menu.getByRole("link", { name: "推移グラフ" })).toBeInTheDocument();
    expect(menu.getByRole("link", { name: "順位表" })).toBeInTheDocument();
    fireEvent.click(menu.getByRole("link", { name: "データを比較" }));
    expect(toggle()).toHaveAttribute("aria-expanded", "false");
  });

  it("開いている間は Tab キーで背面の本文へ抜けない", () => {
    render(<CategoryView data={data} />);
    fireEvent.click(toggle());
    const search = screen.getByRole("combobox", { name: "クラブを検索" });
    expect(fireEvent.keyDown(search, { key: "Tab" })).toBe(false); // preventDefault された
    expect(toggle()).toHaveAttribute("aria-expanded", "true");
  });

  it("フォーカスがドロワーの外にあっても Esc で閉じ、ボタンにフォーカスが戻る", () => {
    render(<CategoryView data={data} />);
    fireEvent.click(toggle());
    fireEvent.keyDown(document.body, { key: "Escape" });
    expect(toggle()).toHaveAttribute("aria-expanded", "false");
    expect(toggle()).toHaveFocus();
  });

  it("ドロワーの表示は data-drawer で切り替え、狭い画面の CSS では data-drawer が true のときだけ中身を出す", () => {
    const { container } = render(<CategoryView data={data} />);
    expect(nav(container)).toHaveAttribute("data-drawer", "false");
    fireEvent.click(toggle());
    expect(nav(container)).toHaveAttribute("data-drawer", "true");

    const css = readFileSync(path.join(process.cwd(), "app/globals.css"), "utf8");
    const narrow = css.slice(css.indexOf("@media (max-width: 759px) {\n  /* グリッドにすると"));
    expect(narrow).toMatch(/\.site-sidebar-menu\s*\{\s*display:\s*none;/);
    expect(narrow).toMatch(/\.site-sidebar\[data-drawer="true"\] \.site-sidebar-menu\s*\{[^}]*display:\s*flex;/);
    // sticky がページ全体で効くよう、狭い画面ではグリッドにしない
    expect(narrow).toMatch(/\.site-layout\s*\{\s*display:\s*block;/);
  });

  it("ドロワーの外を押すと閉じる", () => {
    const { container } = render(<CategoryView data={data} />);
    fireEvent.click(toggle());
    fireEvent.click(container.querySelector(".site-sidebar-backdrop")!);
    expect(toggle()).toHaveAttribute("aria-expanded", "false");
    expect(container.querySelector(".site-sidebar-backdrop")).toBeNull();
  });

  it("開閉で jrank:sidebar は書き換わらない", () => {
    render(<CategoryView data={data} />);
    fireEvent.click(toggle());
    fireEvent.click(toggle());
    expect(window.localStorage.getItem(SIDEBAR_KEY)).toBeNull();
  });
});
