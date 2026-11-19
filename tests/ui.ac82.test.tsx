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
import type { Section } from "@/lib/viewState";
import { seasonFor } from "./uiFixture";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn() }) }));

/** uiFixture の j1（第 1〜3 節消化）。updatedAt を第 4 節より前にして、次節＝第 4 節がある形（AC44 と同じ） */
const data: SeasonData = { ...seasonFor("j1"), updatedAt: "2026-08-22T00:00:00.000Z" };
const ALL: Section[] = ["chart", "standings", "results", "scatter"];
const LABELS = ["推移グラフ", "順位表", "節ごとの試合", "攻撃と守備"];
const bar = (container: HTMLElement) => container.querySelector<HTMLElement>(".bottom-tabs");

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
  window.sessionStorage.clear();
  window.history.replaceState(null, "", "/j1");
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  window.sessionStorage.clear();
});

// AC82：画面下のタブバー（spec 4 章「全画面共通：スマホでの使いやすさ」）
describe("AC82 画面下のタブバー", () => {
  it("画面 1：狭い画面では画面下の左端に「日程・結果」（tablist の外）、その右に 4 つのタブが並び、推移グラフが選ばれている", () => {
    screenWidth(true);
    const { container } = render(<CategoryView data={data} />);
    const tablist = within(bar(container)!).getByRole("tablist", { name: "表示する内容" });
    expect(tablist).toHaveAttribute("aria-orientation", "horizontal");
    const tabs = within(tablist).getAllByRole("tab");
    expect(tabs.map((t) => t.textContent)).toEqual(LABELS);
    expect(within(tablist).getByRole("tab", { name: "推移グラフ" })).toHaveAttribute("aria-selected", "true");
    // タブは画面下の 1 か所だけ（ドロワーの中には無い）
    expect(screen.getAllByRole("tablist", { name: "表示する内容" })).toHaveLength(1);
    // 「日程・結果」は左端にあり、タブの列の中には無い
    const home = within(bar(container)!).getByRole("link", { name: "日程・結果" });
    expect(home).toHaveAttribute("href", "/");
    expect(tablist).not.toContainElement(home);
    expect(bar(container)!.firstElementChild).toBe(home);
    expect(home).not.toHaveAttribute("aria-current");
  });

  it("画面 1：「順位表」を押すと順位表のセクションが出て URL が ?section=standings になり、右矢印キーで「節ごとの試合」に移る", () => {
    screenWidth(true);
    const { container } = render(<CategoryView data={data} />);
    const tablist = within(bar(container)!).getByRole("tablist", { name: "表示する内容" });
    fireEvent.click(within(tablist).getByRole("tab", { name: "順位表" }));
    expect(window.location.search).toBe("?section=standings");
    expect(within(tablist).getByRole("tab", { name: "順位表" })).toHaveAttribute("aria-selected", "true");
    expect(container.querySelector("#section-panel-standings")).toHaveAttribute("data-active", "true");

    fireEvent.keyDown(tablist, { key: "ArrowRight" });
    expect(window.location.search).toBe("?section=results");
    expect(within(tablist).getByRole("tab", { name: "節ごとの試合" })).toHaveAttribute("aria-selected", "true");
    expect(within(tablist).getByRole("tab", { name: "節ごとの試合" })).toHaveFocus();
  });

  it("画面 1：押して切り替えたとき、セクションの先頭が画面より上に隠れていればヘッダーのすぐ下まで戻し、見えていれば動かさない", () => {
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
    const tablist = within(bar(container)!).getByRole("tablist", { name: "表示する内容" });
    const standings = container.querySelector<HTMLElement>("#section-panel-standings")!;
    const results = container.querySelector<HTMLElement>("#section-panel-results")!;
    vi.spyOn(standings, "getBoundingClientRect").mockReturnValue({ top: -300 } as DOMRect);
    vi.spyOn(results, "getBoundingClientRect").mockReturnValue({ top: 120 } as DOMRect);
    Object.defineProperty(window, "scrollY", { configurable: true, value: 1000 });

    fireEvent.click(within(tablist).getByRole("tab", { name: "順位表" }));
    expect(scrollTo).toHaveBeenCalledTimes(1);
    expect(scrollTo).toHaveBeenCalledWith({ top: 1000 - 300 - 50 });

    fireEvent.click(within(tablist).getByRole("tab", { name: "節ごとの試合" }));
    expect(scrollTo).toHaveBeenCalledTimes(1); // 先頭が見えているので動かさない

    header.remove();
    Object.defineProperty(window, "scrollY", { configurable: true, value: 0 });
  });

  it("画面 3：画面下に「日程・結果」と同じ 4 つがリンクとして並び、「順位表」は /j1?section=standings を指す", () => {
    screenWidth(true);
    const { container } = render(
      <PageSidebarLayout season="2026-2027" category="j1" sections={ALL}>
        <p>本文</p>
      </PageSidebarLayout>,
    );
    const list = within(bar(container)!).getByRole("list", { name: "表示する内容" });
    const links = within(list).getAllByRole("link");
    expect(links.map((a) => a.textContent)).toEqual(LABELS);
    expect(within(list).getByRole("link", { name: "順位表" })).toHaveAttribute("href", "/j1?section=standings");
    expect(within(bar(container)!).queryAllByRole("tab")).toEqual([]);
    expect(within(bar(container)!).getByRole("link", { name: "日程・結果" })).toHaveAttribute("href", "/");
  });

  it("ホームページの画面下では「日程・結果」に aria-current=page が付く", () => {
    screenWidth(true);
    const { container } = render(
      <CompareSidebarLayout compareCurrent={false} homeCurrent>
        <p>本文</p>
      </CompareSidebarLayout>,
    );
    expect(within(bar(container)!).getByRole("link", { name: "日程・結果" })).toHaveAttribute("aria-current", "page");
  });

  it("広い画面ではタブバーを出さない（セクションはサイドバーに出る）", () => {
    screenWidth(false);
    const { container } = render(<CategoryView data={data} />);
    expect(bar(container)).toBeNull();
    expect(container.querySelector(".site-sidebar-menu")).toContainElement(
      screen.getByRole("tablist", { name: "表示する内容" }),
    );
  });

  it("下端に固定し、ホームバーの余白（safe-area-inset-bottom）を足し、本文の下にタブバーの高さぶんの余白を空ける", () => {
    const css = readFileSync(path.join(process.cwd(), "app/globals.css"), "utf8");
    const rule = css.match(/\n\.bottom-tabs\s*\{([^}]*)\}/)?.[1] ?? "";
    expect(rule).toMatch(/position:\s*fixed;/);
    expect(rule).toMatch(/bottom:\s*0;/);
    expect(rule).toMatch(/env\(safe-area-inset-bottom\)/);
    expect(css).toMatch(/body:has\(\.bottom-tabs\)\s*\{[^}]*padding-bottom:[^;]*56px[^;]*env\(safe-area-inset-bottom\)/);
    // 項目の高さは 56px
    expect(css.match(/\n\.bottom-tab\s*\{([^}]*)\}/)?.[1]).toMatch(/height:\s*56px;/);
  });

  it("開いたドロワー（と暗い幕）の層はタブバーより手前に出る（レビュー指摘の再発防止）", () => {
    const css = readFileSync(path.join(process.cwd(), "app/globals.css"), "utf8");
    const zOf = (selector: string) => {
      const escaped = selector.replace(/[.[\]"]/g, (c) => `\\${c}`);
      // 同じセレクタのルールが複数あるので、z-index を書いているものを採る
      const bodies = [...css.matchAll(new RegExp(`\\n\\s*${escaped}\\s*\\{([^}]*)\\}`, "g"))].map((m) => m[1]);
      const z = bodies.map((b) => b.match(/z-index:\s*(\d+)/)?.[1]).find((v) => v !== undefined);
      return Number(z ?? NaN);
    };
    // ドロワーと幕は .site-sidebar の中にあり、.site-sidebar の z-index で外と比べられる
    expect(zOf('.site-sidebar[data-drawer="true"]')).toBeGreaterThan(zOf(".bottom-tabs"));
    expect(zOf(".site-sidebar")).toBeLessThan(zOf(".bottom-tabs"));
  });

  it("viewport に viewport-fit=cover を付け、拡大・縮小は禁止しない", () => {
    expect(viewport.viewportFit).toBe("cover");
    expect(viewport.userScalable).toBeUndefined();
    expect(viewport.maximumScale).toBeUndefined();
  });
});
