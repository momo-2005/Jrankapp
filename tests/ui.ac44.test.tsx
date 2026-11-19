import { readFileSync } from "node:fs";
import path from "node:path";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CategoryView } from "@/components/CategoryView";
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
/** 試合が 1 つも無い */
const empty: SeasonData = { ...seasonFor("j1"), matches: [] };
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
  window.localStorage.clear();
});

// AC44：画面 1 のセクションタブ
describe("AC44 画面 1 のセクションタブ", () => {
  it("4 つのタブが並び（「試合結果」「次節」は無い）、次節が無いシーズンでも同じ", () => {
    openAt("");
    const { unmount } = render(<CategoryView data={withNext} />);
    expect(sectionTabs()).toEqual(["推移グラフ", "順位表", "節ごとの試合", "攻撃と守備"]);
    unmount();

    render(<CategoryView data={withoutNext} />);
    expect(sectionTabs()).toEqual(["推移グラフ", "順位表", "節ごとの試合", "攻撃と守備"]);
  });

  it("消化済みの試合が無く、これからの試合だけがあるシーズンは「推移グラフ」と「節ごとの試合」だけ", () => {
    openAt("");
    render(<CategoryView data={notStarted} />);
    expect(sectionTabs()).toEqual(["推移グラフ", "節ごとの試合"]);
  });

  it("試合が 1 つも無いシーズンは「推移グラフ」だけ", () => {
    openAt("");
    render(<CategoryView data={empty} />);
    expect(sectionTabs()).toEqual(["推移グラフ"]);
  });

  it("初期は推移グラフが選ばれ、そのセクションだけが表示される", () => {
    openAt("");
    const { container } = render(<CategoryView data={withNext} />);
    expect(screen.getByRole("tab", { name: "推移グラフ" })).toHaveAttribute("aria-selected", "true");
    expect(panelActive(container)).toEqual({
      chart: "true",
      standings: "false",
      results: "false",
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

    fireEvent.click(screen.getByRole("tab", { name: "節ごとの試合" }));
    expect(window.location.search).toBe("?section=results");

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
    expect(screen.getByRole("tab", { name: "節ごとの試合" })).toHaveAttribute("aria-selected", "true");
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

    // 試合が 1 つも無いシーズンの ?section=results・?section=next（next は section を省いた URL に直る）
    openAt("?section=results");
    const second = render(<CategoryView data={empty} />);
    expect(screen.getByRole("tab", { name: "推移グラフ" })).toHaveAttribute("aria-selected", "true");
    second.unmount();
    openAt("?section=next");
    render(<CategoryView data={empty} />);
    expect(screen.getByRole("tab", { name: "推移グラフ" })).toHaveAttribute("aria-selected", "true");
    expect(window.location.search).toBe("");
  });

  it("節ごとの試合の前後のボタンで、消化済みの最大節までは節が 1 つずつ動き、順位表の節も同じになる。第 1 節では前へ押せない", () => {
    openAt("?section=results");
    render(<CategoryView data={withNext} />);
    const prev = screen.getByRole("button", { name: "前の節の試合" });
    const next = screen.getByRole("button", { name: "次の節の試合" });
    expect(screen.getByRole("heading", { name: "第3節の試合" })).toBeInTheDocument();

    fireEvent.click(prev);
    expect(screen.getByRole("heading", { name: "第2節の試合" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "第2節終了時点" })).toBeInTheDocument();

    fireEvent.click(prev);
    expect(screen.getByRole("heading", { name: "第1節の試合" })).toBeInTheDocument();
    expect(prev).toBeDisabled();

    fireEvent.click(next);
    expect(screen.getByRole("heading", { name: "第2節の試合" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "第2節終了時点" })).toBeInTheDocument();
  });

  // サイドバーの開閉（広い画面の開閉ボタン・jrank:sidebar）は仕様から外した（AC63）
});
