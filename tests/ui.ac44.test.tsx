import { readFileSync } from "node:fs";
import path from "node:path";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CategoryView } from "@/components/CategoryView";
import { setSidebarCollapsed, SIDEBAR_KEY } from "@/lib/sidebar";
import type { SeasonData } from "@/lib/types";
import { seasonFor } from "./uiFixture";

const openAt = (query: string) => window.history.replaceState(null, "", `/j1${query}`);
const sectionTabs = () =>
  within(screen.getByRole("tablist", { name: "表示する内容" }))
    .getAllByRole("tab")
    .map((t) => t.textContent);
const panelActive = (container: HTMLElement) =>
  Object.fromEntries(
    [...container.querySelectorAll(".section-panel")].map((p) => [
      p.id.replace("section-panel-", ""),
      p.getAttribute("data-active"),
    ]),
  );

/** uiFixture の j1（第 1〜3 節消化）。updatedAt を第 4 節（8/28）より前にして、次節＝第 4 節がある形 */
const withNext: SeasonData = { ...seasonFor("j1"), updatedAt: "2026-08-22T00:00:00.000Z" };
/** uiFixture の j1 のまま（updatedAt 10/21 は第 4 節より後）＝次節が無い */
const withoutNext = seasonFor("j1");
/** 消化済みの試合が無く、次節だけがある */
const notStarted: SeasonData = {
  ...withNext,
  updatedAt: "2026-08-01T00:00:00.000Z",
  matches: withNext.matches.map((m) => ({ ...m, status: "scheduled", homeScore: null, awayScore: null })),
};

beforeEach(() => {
  window.localStorage.clear();
});

afterEach(() => {
  vi.restoreAllMocks();
  // 保存できなかったときのメモリの値を、次のテストに持ち越さない
  setSidebarCollapsed(false);
  window.localStorage.clear();
});

// AC44：画面 1 のセクションタブ
describe("AC44 画面 1 のセクションタブ", () => {
  it("5 つのタブが並び、出す条件を満たさないタブは出ない", () => {
    openAt("");
    const { unmount } = render(<CategoryView data={withNext} />);
    expect(sectionTabs()).toEqual(["推移グラフ", "順位表", "試合結果", "次節", "攻撃と守備"]);
    unmount();

    render(<CategoryView data={withoutNext} />);
    expect(sectionTabs()).toEqual(["推移グラフ", "順位表", "試合結果", "攻撃と守備"]);
  });

  it("消化済みの試合が無いシーズンは「推移グラフ」と「次節」だけ", () => {
    openAt("");
    render(<CategoryView data={notStarted} />);
    expect(sectionTabs()).toEqual(["推移グラフ", "次節"]);
  });

  it("初期は推移グラフが選ばれ、そのセクションだけが表示される", () => {
    openAt("");
    const { container } = render(<CategoryView data={withNext} />);
    expect(screen.getByRole("tab", { name: "推移グラフ" })).toHaveAttribute("aria-selected", "true");
    expect(panelActive(container)).toEqual({
      chart: "true",
      standings: "false",
      results: "false",
      next: "false",
      scatter: "false",
    });
  });

  it("選んでいないセクションを隠す指定が globals.css にある", () => {
    const css = readFileSync(path.join(process.cwd(), "app/globals.css"), "utf8");
    expect(css).toMatch(/\.section-panel\[data-active="false"\]\s*\{\s*display:\s*none;/);
  });

  it("タブを押すとそのセクションが表示され、URL の section が書き換わる（chart は省略）。履歴は増えない", () => {
    openAt("");
    const historyLength = window.history.length;
    const { container } = render(<CategoryView data={withNext} />);

    fireEvent.click(screen.getByRole("tab", { name: "順位表" }));
    expect(screen.getByRole("tab", { name: "順位表" })).toHaveAttribute("aria-selected", "true");
    expect(panelActive(container).standings).toBe("true");
    expect(panelActive(container).chart).toBe("false");
    expect(window.location.search).toBe("?section=standings");

    fireEvent.click(screen.getByRole("tab", { name: "次節" }));
    expect(window.location.search).toBe("?section=next");

    fireEvent.click(screen.getByRole("tab", { name: "推移グラフ" }));
    expect(window.location.search).toBe("");
    expect(window.history.length).toBe(historyLength);
  });

  it("ほかの操作をしても section は残る", () => {
    openAt("?section=standings");
    render(<CategoryView data={withNext} />);
    fireEvent.click(screen.getByRole("tab", { name: "ホーム" }));
    expect(window.location.search).toBe("?table=home&section=standings");
  });

  it("矢印キーでも切り替わる", () => {
    openAt("");
    render(<CategoryView data={withNext} />);
    const list = screen.getByRole("tablist", { name: "表示する内容" });
    fireEvent.keyDown(list, { key: "ArrowRight" });
    expect(screen.getByRole("tab", { name: "順位表" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("tab", { name: "順位表" })).toHaveFocus();
    fireEvent.keyDown(list, { key: "ArrowDown" });
    expect(screen.getByRole("tab", { name: "試合結果" })).toHaveAttribute("aria-selected", "true");
    fireEvent.keyDown(list, { key: "ArrowUp" });
    fireEvent.keyDown(list, { key: "ArrowLeft" });
    expect(screen.getByRole("tab", { name: "推移グラフ" })).toHaveAttribute("aria-selected", "true");
    // 先頭から戻ると末尾へ
    fireEvent.keyDown(list, { key: "ArrowLeft" });
    expect(screen.getByRole("tab", { name: "攻撃と守備" })).toHaveAttribute("aria-selected", "true");
  });

  it("?section=standings で開くと順位表が選ばれる", () => {
    openAt("?section=standings");
    render(<CategoryView data={withNext} />);
    expect(screen.getByRole("tab", { name: "順位表" })).toHaveAttribute("aria-selected", "true");
  });

  it("知らない値・条件を満たさない値では推移グラフになる", () => {
    openAt("?section=bogus");
    const { unmount } = render(<CategoryView data={withNext} />);
    expect(screen.getByRole("tab", { name: "推移グラフ" })).toHaveAttribute("aria-selected", "true");
    unmount();

    // 次節が無いシーズンの ?section=next
    openAt("?section=next");
    render(<CategoryView data={withoutNext} />);
    expect(screen.getByRole("tab", { name: "推移グラフ" })).toHaveAttribute("aria-selected", "true");
  });

  it("試合結果の前後のボタンで節が 1 つずつ動き、順位表の節も同じになる。端では押せない", () => {
    openAt("?section=results");
    render(<CategoryView data={withNext} />);
    const prev = screen.getByRole("button", { name: "前の節の試合結果" });
    const next = screen.getByRole("button", { name: "次の節の試合結果" });
    expect(screen.getByRole("heading", { name: "第3節の試合結果" })).toBeInTheDocument();
    expect(next).toBeDisabled();

    fireEvent.click(prev);
    expect(screen.getByRole("heading", { name: "第2節の試合結果" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "第2節終了時点" })).toBeInTheDocument();

    fireEvent.click(prev);
    expect(screen.getByRole("heading", { name: "第1節の試合結果" })).toBeInTheDocument();
    expect(prev).toBeDisabled();

    fireEvent.click(next);
    expect(screen.getByRole("heading", { name: "第2節の試合結果" })).toBeInTheDocument();
  });

  it("「メニューを隠す」で畳み、localStorage に collapsed を覚える。もう一度押すと開く", () => {
    openAt("");
    const { container } = render(<CategoryView data={withNext} />);
    const toggle = screen.getByRole("button", { name: "メニューを隠す" });
    expect(toggle).toHaveAttribute("aria-expanded", "true");

    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    expect(toggle).toHaveTextContent("メニューを表示");
    expect(window.localStorage.getItem(SIDEBAR_KEY)).toBe("collapsed");
    expect(container.querySelector(".section-layout")).toHaveAttribute("data-collapsed", "true");

    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute("aria-expanded", "true");
    expect(window.localStorage.getItem(SIDEBAR_KEY)).toBe("expanded");
  });

  it("collapsed が保存されていれば畳んだ状態で開く", () => {
    window.localStorage.setItem(SIDEBAR_KEY, "collapsed");
    openAt("");
    render(<CategoryView data={withNext} />);
    expect(screen.getByRole("button", { name: "メニューを表示" })).toHaveAttribute("aria-expanded", "false");
  });

  it("localStorage が例外を投げても開いた状態で表示され、押しても畳める", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    openAt("");
    render(<CategoryView data={withNext} />);
    const toggle = screen.getByRole("button", { name: "メニューを隠す" });
    expect(toggle).toHaveAttribute("aria-expanded", "true");
    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute("aria-expanded", "false");
  });
});
