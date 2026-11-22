import { readFileSync } from "node:fs";
import path from "node:path";
import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CompareSidebarLayout } from "@/components/CompareSidebarLayout";
import { NARROW_QUERY } from "@/lib/media";
import { IGNORE_TOUCH } from "@/lib/touch";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn() }) }));

function swipe(target: Element, dx: number) {
  const start = [{ clientX: 100, clientY: 300, target }];
  fireEvent.touchStart(target, { touches: start, changedTouches: start });
  fireEvent.touchEnd(target, { touches: [], changedTouches: [{ clientX: 100 + dx, clientY: 300, target }] });
}

const toggle = () => screen.getByRole("button", { name: /^メニューを(表示|隠す)$/ });

function renderPage() {
  render(
    <CompareSidebarLayout compareCurrent={false} homeCurrent>
      {/* 実際のグラフと同じく、タッチを外枠で止める（Recharts に届かせない。spec「グラフのタッチ操作」） */}
      <figure className="chart" {...IGNORE_TOUCH}>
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
  return scroller;
}

beforeEach(() => {
  vi.stubGlobal(
    "matchMedia",
    vi.fn((query: string) => ({ matches: query === NARROW_QUERY, media: query, addEventListener: vi.fn(), removeEventListener: vi.fn() })),
  );
});
afterEach(() => {
  vi.unstubAllGlobals();
});

// AC104：推移グラフ・順位表の上でも右スワイプで開く
describe("AC104 推移グラフ・順位表の上でも右スワイプで開く", () => {
  it("グラフ（.chart。IGNORE_TOUCH 付き）の上で右へ 80px スワイプすると開く", () => {
    renderPage();
    swipe(screen.getByText("グラフ"), 80);
    expect(toggle()).toHaveAttribute("aria-expanded", "true");
  });

  it("横にスクロールできる表は、いちばん左（scrollLeft 0）なら開く", () => {
    const scroller = renderPage();
    scroller.scrollLeft = 0;
    swipe(screen.getByText("表"), 80);
    expect(toggle()).toHaveAttribute("aria-expanded", "true");
  });

  it("横にスクロールできる表で、まだ左へ戻せる（scrollLeft > 0）ときは表を優先して開かない", () => {
    const scroller = renderPage();
    scroller.scrollLeft = 120;
    swipe(screen.getByText("表"), 80);
    expect(toggle()).toHaveAttribute("aria-expanded", "false");
  });

  it("globals.css：html と body に overscroll-behavior-x: none", () => {
    const css = readFileSync(path.join(process.cwd(), "app/globals.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
    expect(css).toMatch(/\nhtml,\s*body\s*\{[^}]*overscroll-behavior-x:\s*none;/);
  });
});
