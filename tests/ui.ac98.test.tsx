import { readFileSync } from "node:fs";
import path from "node:path";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { viewport } from "@/app/layout";
import { CategoryView } from "@/components/CategoryView";
import { CompareSidebarLayout } from "@/components/CompareSidebarLayout";
import { PageSidebarLayout } from "@/components/PageSidebarLayout";
import { NARROW_QUERY } from "@/lib/media";
import type { SeasonData } from "@/lib/types";
import { seasonFor } from "./uiFixture";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn() }) }));

/** uiFixture の j1（第 1〜3 節消化）。次節がある形（AC44 と同じ） */
const data: SeasonData = { ...seasonFor("j1"), updatedAt: "2026-08-22T00:00:00.000Z" };
const LABELS = ["推移グラフ", "順位表", "節ごとの試合", "攻撃と守備"];
const css = () => readFileSync(path.join(process.cwd(), "app/globals.css"), "utf8");
const toggle = () => screen.getByRole("button", { name: /^メニューを(表示|隠す)$/ });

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

/** target の上で指を (dx, dy) だけ動かして離す。fingers は触れている指の数 */
function swipe(target: Element, dx: number, dy: number, fingers = 1) {
  const start = Array.from({ length: fingers }, () => ({ clientX: 100, clientY: 300, target }));
  fireEvent.touchStart(target, { touches: start, changedTouches: start });
  const end = [{ clientX: 100 + dx, clientY: 300 + dy, target }];
  fireEvent.touchEnd(target, { touches: [], changedTouches: end });
}

beforeEach(() => {
  window.sessionStorage.clear();
  window.history.replaceState(null, "", "/j1");
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  window.sessionStorage.clear();
});

// AC98：狭い画面のナビはドロワー 1 つとスワイプ
describe("AC98 狭い画面のナビはドロワー 1 つとスワイプ", () => {
  it("画面 1・3・4・ホームページのどれにも画面下のタブバーが無く、CSS にも .bottom-tabs の指定が無い", () => {
    screenWidth(true);
    const views = [
      render(<CategoryView data={data} />),
      render(
        <PageSidebarLayout season="2026-2027" category="j1" sections={["chart"]} resultsCurrent>
          <p>本文</p>
        </PageSidebarLayout>,
      ),
      render(
        <CompareSidebarLayout compareCurrent homeCurrent={false}>
          <p>本文</p>
        </CompareSidebarLayout>,
      ),
      render(
        <CompareSidebarLayout compareCurrent={false} homeCurrent>
          <p>本文</p>
        </CompareSidebarLayout>,
      ),
    ];
    for (const { container } of views) expect(container.querySelector(".bottom-tabs, .bottom-tab")).toBeNull();
    expect(css()).not.toMatch(/\.bottom-tabs?\b/);
  });

  it("画面 1：ドロワーに日程・結果・4 つのタブ・対戦表・データを比較があり、タブは 1 か所だけ。タブを押すと切り替えて閉じ、矢印キーでは閉じない", () => {
    screenWidth(true);
    const { container } = render(<CategoryView data={data} />);
    fireEvent.click(toggle());
    const menu = within(container.querySelector<HTMLElement>("#site-sidebar-menu")!);
    expect(menu.getByRole("link", { name: "日程・結果" })).toHaveAttribute("href", "/");
    const tablist = menu.getByRole("tablist", { name: "表示する内容" });
    expect(within(tablist).getAllByRole("tab").map((t) => t.textContent)).toEqual(LABELS);
    expect(screen.getAllByRole("tablist", { name: "表示する内容" })).toHaveLength(1);
    expect(menu.getByRole("link", { name: "対戦表" })).toBeInTheDocument();
    expect(menu.getByRole("link", { name: "データを比較" })).toBeInTheDocument();

    fireEvent.click(within(tablist).getByRole("tab", { name: "順位表" }));
    expect(window.location.search).toBe("?section=standings");
    expect(container.querySelector("#section-panel-standings")).toHaveAttribute("data-active", "true");
    expect(toggle()).toHaveAttribute("aria-expanded", "false");
    expect(toggle()).toHaveFocus();

    fireEvent.click(toggle());
    fireEvent.keyDown(screen.getByRole("tablist", { name: "表示する内容" }), { key: "ArrowDown" });
    expect(window.location.search).toBe("?section=results");
    expect(toggle()).toHaveAttribute("aria-expanded", "true");
  });

  it("画面 1：タブで切り替えたとき、セクションの先頭が画面より上に隠れていればヘッダーのすぐ下まで戻し、見えていれば動かさない", () => {
    screenWidth(true);
    const scrollTo = vi.fn();
    vi.stubGlobal("scrollTo", scrollTo);
    vi.stubGlobal("requestAnimationFrame", (cb: FrameRequestCallback) => {
      cb(0);
      return 0;
    });
    const header = document.createElement("header");
    header.className = "site-header";
    document.body.prepend(header);
    vi.spyOn(header, "getBoundingClientRect").mockReturnValue({ bottom: 50 } as DOMRect);

    const { container } = render(<CategoryView data={data} />);
    const standings = container.querySelector<HTMLElement>("#section-panel-standings")!;
    const results = container.querySelector<HTMLElement>("#section-panel-results")!;
    vi.spyOn(standings, "getBoundingClientRect").mockReturnValue({ top: -300 } as DOMRect);
    vi.spyOn(results, "getBoundingClientRect").mockReturnValue({ top: 120 } as DOMRect);
    Object.defineProperty(window, "scrollY", { configurable: true, value: 1000 });

    fireEvent.click(toggle());
    fireEvent.click(screen.getByRole("tab", { name: "順位表" }));
    expect(scrollTo).toHaveBeenCalledTimes(1);
    expect(scrollTo).toHaveBeenCalledWith({ top: 1000 - 300 - 50 });

    fireEvent.click(toggle());
    fireEvent.click(screen.getByRole("tab", { name: "節ごとの試合" }));
    expect(scrollTo).toHaveBeenCalledTimes(1);

    header.remove();
    Object.defineProperty(window, "scrollY", { configurable: true, value: 0 });
  });

  it("本文の上で右へ 80px・下へ 10px のスワイプで開き、開いているときに左へ 80px で閉じる", () => {
    screenWidth(true);
    render(
      <CompareSidebarLayout compareCurrent={false} homeCurrent>
        <p>本文</p>
      </CompareSidebarLayout>,
    );
    const body = screen.getByText("本文");
    swipe(body, 80, 10);
    expect(toggle()).toHaveAttribute("aria-expanded", "true");
    swipe(body, -80, 0);
    expect(toggle()).toHaveAttribute("aria-expanded", "false");
  });

  it("短い・縦に大きい・指 2 本・input・.chart・横にスクロールできる要素の中で始めた動きでは開かない", () => {
    screenWidth(true);
    render(
      <CompareSidebarLayout compareCurrent={false} homeCurrent>
        <p>本文</p>
        <input aria-label="入力" />
        <figure className="chart">
          <span>グラフ</span>
        </figure>
        <div data-testid="scroller" style={{ overflowX: "auto" }}>
          <span>表</span>
        </div>
      </CompareSidebarLayout>,
    );
    const scroller = screen.getByTestId("scroller");
    Object.defineProperty(scroller, "scrollWidth", { configurable: true, value: 800 });
    Object.defineProperty(scroller, "clientWidth", { configurable: true, value: 300 });
    const body = screen.getByText("本文");

    swipe(body, 40, 0);
    swipe(body, 80, 60);
    swipe(body, 80, 0, 2);
    swipe(screen.getByRole("textbox", { name: "入力" }), 80, 0);
    swipe(screen.getByText("グラフ"), 80, 0);
    swipe(screen.getByText("表"), 80, 0);
    expect(toggle()).toHaveAttribute("aria-expanded", "false");
  });

  it("広い画面では右へ 80px スワイプしても何も起きない", () => {
    screenWidth(false);
    const { container } = render(
      <CompareSidebarLayout compareCurrent={false} homeCurrent>
        <p>本文</p>
      </CompareSidebarLayout>,
    );
    swipe(screen.getByText("本文"), 80, 0);
    expect(container.querySelector(".site-sidebar")).toHaveAttribute("data-drawer", "false");
    expect(screen.queryByRole("button", { name: /^メニューを/ })).toBeNull();
  });

  it("viewport に viewport-fit=cover があり、reduced-motion でドロワーの動きを止める", () => {
    expect(viewport.viewportFit).toBe("cover");
    expect(viewport.userScalable).toBeUndefined();
    expect(css()).toMatch(
      /@media \(prefers-reduced-motion: reduce\)\s*\{\s*\.site-sidebar\[data-drawer="true"\] \.site-sidebar-menu\s*\{\s*animation:\s*none;/,
    );
  });
});
