import { readFileSync } from "node:fs";
import path from "node:path";
import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CompareSidebarLayout } from "@/components/CompareSidebarLayout";
import { NARROW_QUERY } from "@/lib/media";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn() }) }));

/** max-width: 759px のメディアクエリの中身（入れ子の波かっこを数えて取り出す） */
function narrowCss(): string {
  const css = readFileSync(path.join(process.cwd(), "app/globals.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
  const blocks: string[] = [];
  for (const m of css.matchAll(/@media \(max-width: 759px\)\s*\{/g)) {
    let depth = 1;
    let i = m.index! + m[0].length;
    const start = i;
    for (; i < css.length && depth > 0; i++) depth += css[i] === "{" ? 1 : css[i] === "}" ? -1 : 0;
    blocks.push(css.slice(start, i - 1));
  }
  return blocks.join("\n");
}
const ruleIn = (text: string, selector: string) =>
  [...text.matchAll(/([^{}]+)\{([^}]*)\}/g)]
    .filter((m) => m[1].trim() === selector)
    .map((m) => m[2])
    .join("\n");

function swipeFrom(target: Element, x: number, dx: number) {
  const start = [{ clientX: x, clientY: 300, target }];
  fireEvent.touchStart(target, { touches: start, changedTouches: start });
  fireEvent.touchEnd(target, { touches: [], changedTouches: [{ clientX: x + dx, clientY: 300, target }] });
}

afterEach(() => {
  vi.unstubAllGlobals();
});

// AC101：開くボタンは見せない・左端は「戻る」に任せる
describe("AC101 開くボタンは見せない・左端は「戻る」に任せる", () => {
  it("狭い画面の CSS で、開くボタンはキーボードのフォーカス時だけ画面に出る", () => {
    const narrow = narrowCss();
    const hidden = ruleIn(narrow, ".site-sidebar-toggle:not(:focus-visible)");
    expect(hidden).toMatch(/clip-path:\s*inset\(50%\);/);
    expect(hidden).toMatch(/position:\s*absolute;/);
    expect(hidden).toMatch(/width:\s*1px;/);
    expect(hidden).toMatch(/height:\s*1px;/);
    expect(ruleIn(narrow, ".site-sidebar-toggle:focus-visible")).toMatch(/position:\s*fixed;/);
  });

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
