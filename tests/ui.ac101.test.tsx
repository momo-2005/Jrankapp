import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CompareSidebarLayout } from "@/components/CompareSidebarLayout";
import { NARROW_QUERY } from "@/lib/media";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn() }) }));

function swipeFrom(target: Element, x: number, dx: number) {
  const start = [{ clientX: x, clientY: 300, target }];
  fireEvent.touchStart(target, { touches: start, changedTouches: start });
  fireEvent.touchEnd(target, { touches: [], changedTouches: [{ clientX: x + dx, clientY: 300, target }] });
}

afterEach(() => {
  vi.unstubAllGlobals();
});

// AC101：左端は「戻る」に任せる（「開くボタンは見せない」は AC132 に置き換えた）
describe("AC101 左端は「戻る」に任せる", () => {
  it("左端（x=10）からの右スワイプでは開かず、x=100 からなら開く", () => {
    vi.stubGlobal(
      "matchMedia",
      vi.fn((query: string) => ({ matches: query === NARROW_QUERY, media: query, addEventListener: vi.fn(), removeEventListener: vi.fn() })),
    );
    render(
      <CompareSidebarLayout compareCurrent={false} homeCurrent>
        <p>本文</p>
      </CompareSidebarLayout>,
    );
    const toggle = screen.getByRole("button", { name: /^メニューを(表示|隠す)$/ });
    swipeFrom(screen.getByText("本文"), 10, 80);
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    swipeFrom(screen.getByText("本文"), 100, 80);
    expect(toggle).toHaveAttribute("aria-expanded", "true");
  });
});
