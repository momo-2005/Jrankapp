import { readFileSync } from "node:fs";
import path from "node:path";
import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CompareSidebarLayout } from "@/components/CompareSidebarLayout";
import { NARROW_QUERY } from "@/lib/media";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn() }) }));

/** max-width: 759px のメディアクエリの中身（入れ子の波かっこを数えて取り出す。コメントは除く） */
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

/** セレクタが selector を含むルールの中身 */
const rulesMatching = (text: string, test: (selector: string) => boolean) =>
  [...text.matchAll(/([^{}]+)\{([^}]*)\}/g)].filter((m) => test(m[1].trim())).map((m) => m[2]);

function stubWidth(narrow: boolean) {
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

afterEach(() => {
  vi.unstubAllGlobals();
});

// AC132：狭い画面の開くボタンを常に見せる
describe("AC132 狭い画面の開くボタンを常に見せる", () => {
  it("狭い画面の CSS に、開くボタンを隠す指定が無く、左上に固定して出す", () => {
    const narrow = narrowCss();
    const toggleRules = rulesMatching(narrow, (s) => s.includes(".site-sidebar-toggle")).join("\n");
    expect(toggleRules).not.toMatch(/clip-path:\s*inset\(50%\)/);
    expect(toggleRules).not.toMatch(/(^|[^-])width:\s*1px;/);
    expect(toggleRules).not.toMatch(/(^|[^-])height:\s*1px;/);
    const toggle = rulesMatching(narrow, (s) => s === ".site-sidebar-toggle").join("\n");
    expect(toggle).toMatch(/position:\s*fixed;/);
    expect(toggle).toMatch(/top:/);
    expect(toggle).toMatch(/left:/);
  });

  it("ボタンはヘッダー（z-index 10）より手前の層（サイドバー）にある", () => {
    const narrow = narrowCss();
    const sidebar = rulesMatching(narrow, (s) => s === ".site-sidebar").join("\n");
    const z = Number(sidebar.match(/z-index:\s*(\d+);/)?.[1]);
    expect(z).toBeGreaterThan(10);
  });

  it("サイドバーのあるページだけヘッダーの左の余白を広げる（:has(.site-sidebar)）", () => {
    const narrow = narrowCss();
    const header = rulesMatching(narrow, (s) => s.includes(":has(.site-sidebar)") && s.includes(".site-header")).join("\n");
    expect(header).toMatch(/padding-left:/);
  });

  it("狭い画面では「メニューを表示」のボタンがあり、押すとドロワーが開く", () => {
    stubWidth(true);
    render(
      <CompareSidebarLayout compareCurrent homeCurrent={false}>
        <p>本文</p>
      </CompareSidebarLayout>,
    );
    const toggle = screen.getByRole("button", { name: "メニューを表示" });
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute("aria-expanded", "true");
  });

  it("広い画面ではボタンは無い", () => {
    stubWidth(false);
    render(
      <CompareSidebarLayout compareCurrent homeCurrent={false}>
        <p>本文</p>
      </CompareSidebarLayout>,
    );
    expect(screen.queryByRole("button", { name: /^メニューを(表示|隠す)$/ })).toBeNull();
  });
});
