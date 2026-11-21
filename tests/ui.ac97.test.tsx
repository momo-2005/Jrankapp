import { readFileSync } from "node:fs";
import path from "node:path";
import { render } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { HomeView } from "@/components/HomeView";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn() }) }));

/** max-width: 639px のメディアクエリの中身（入れ子の波かっこを数えて取り出す） */
function narrowBlocks(css: string): string[] {
  const blocks: string[] = [];
  for (const m of css.matchAll(/@media \(max-width: 639px\)\s*\{/g)) {
    let depth = 1;
    let i = m.index! + m[0].length;
    const start = i;
    for (; i < css.length && depth > 0; i++) depth += css[i] === "{" ? 1 : css[i] === "}" ? -1 : 0;
    blocks.push(css.slice(start, i - 1));
  }
  return blocks;
}

// AC97：日程・結果のカレンダーは日付の右
describe("AC97 日程・結果のカレンダーは日付の右", () => {
  it("選んでいる日のすぐ後ろ（右）にカレンダーのボタンがある", () => {
    const { container } = render(<HomeView today="2026-11-20" selected="2026-11-20" rows={[]} matchDates={[]} />);
    const center = container.querySelector(".home-date-center")!;
    const current = center.querySelector(".home-date-current")!;
    const button = center.querySelector('button[aria-label="カレンダー"], button[title="カレンダー"]')!;
    expect(button).not.toBeNull();
    expect(current.compareDocumentPosition(button) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(current.nextElementSibling).toContainElement(button as HTMLElement);
  });

  it("640px 未満でも .home-date-center を縦並び（column）にしない", () => {
    const css = readFileSync(path.join(process.cwd(), "app/globals.css"), "utf8");
    const blocks = narrowBlocks(css);
    expect(blocks.length).toBeGreaterThan(0);
    for (const block of blocks) {
      const rule = block.match(/\.home-date-center\s*\{([^}]*)\}/)?.[1] ?? "";
      expect(rule).not.toMatch(/flex-direction:\s*column/);
    }
  });
});
