import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const css = readFileSync(path.join(process.cwd(), "app/globals.css"), "utf8");

/** `@media (pointer: coarse) { ... }` の中身をすべて取り出す（入れ子の波かっこを数えて閉じを探す） */
function coarseBlocks(): string[] {
  const head = "@media (pointer: coarse) {";
  const blocks: string[] = [];
  let from = css.indexOf(head);
  while (from !== -1) {
    let depth = 0;
    let i = from + head.length - 1;
    for (; i < css.length; i++) {
      if (css[i] === "{") depth++;
      else if (css[i] === "}" && --depth === 0) break;
    }
    blocks.push(css.slice(from + head.length, i));
    from = css.indexOf(head, i);
  }
  return blocks;
}

/** 指で触る端末のブロックの中で、そのセレクタを含むルールの property の値（px）の最大 */
function coarsePx(selector: string, property: "min-height" | "min-width"): number {
  let best = NaN;
  for (const block of coarseBlocks()) {
    // コメントを除いてからルールに分ける
    for (const m of block.replace(/\/\*[\s\S]*?\*\//g, "").matchAll(/([^{}]+)\{([^}]*)\}/g)) {
      const selectors = m[1].split(",").map((s) => s.trim());
      const v = m[2].match(new RegExp(`(?:^|[;\\s])${property}:\\s*(\\d+)px;`))?.[1];
      if (selectors.includes(selector) && v !== undefined) best = Number.isNaN(best) ? Number(v) : Math.max(best, Number(v));
    }
  }
  return best;
}

const TALL = [
  ".tab",
  ".action-button",
  ".club-selector-actions button",
  ".round-slider button",
  ".season-select select",
  ".head-to-head-pick select",
  ".compare-add select",
  ".compare-add button",
  ".compare-items .remove",
  ".more-toggle",
  ".favorite-button",
  ".club-toggle",
  ".site-sidebar-toggle",
];
const SQUARE = [".round-slider button", ".compare-items .remove", ".favorite-button", ".site-sidebar-toggle"];

// AC84：押す場所 44px（spec 4 章「全画面共通：スマホでの使いやすさ」）
describe("AC84 押す場所 44px", () => {
  it.each(TALL)("指で触る端末では %s の高さが 44px 以上", (selector) => {
    expect(coarsePx(selector, "min-height")).toBeGreaterThanOrEqual(44);
  });

  it.each(SQUARE)("丸いボタン・☆ の %s は幅も 44px 以上", (selector) => {
    expect(coarsePx(selector, "min-width")).toBeGreaterThanOrEqual(44);
  });

  it("表の中の小さな丸（.result-badge）は対象にしない", () => {
    expect(coarseBlocks().join("\n")).not.toContain(".result-badge");
  });
});
