import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const css = readFileSync(path.join(process.cwd(), "app/globals.css"), "utf8");

/** `@media (max-width: 759px) { ... }` の中身をすべて取り出す（入れ子の波かっこを数えて閉じを探す） */
function narrowBlocks(): string[] {
  const head = "@media (max-width: 759px) {";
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

/** ルールの中の font-size を px にする（rem は 16px） */
function fontSizePx(body: string): number {
  const m = body.match(/font-size:\s*([\d.]+)(rem|px);/);
  if (!m) return NaN;
  return m[2] === "rem" ? Number(m[1]) * 16 : Number(m[1]);
}

/** 狭い画面のブロックの中で、そのセレクタを含むルールの font-size（px） */
function narrowFontSize(selector: string): number {
  for (const block of narrowBlocks()) {
    for (const m of block.matchAll(/([^{}]+)\{([^}]*)\}/g)) {
      const selectors = m[1].split(",").map((s) => s.trim());
      if (selectors.includes(selector) && /font-size/.test(m[2])) return fontSizePx(m[2]);
    }
  }
  return NaN;
}

// AC83：入力欄で自動拡大しない（spec 4 章「全画面共通：スマホでの使いやすさ」）
describe("AC83 入力欄で自動拡大しない", () => {
  it.each([".club-search-input", ".season-select select", ".compare-add select", ".head-to-head-pick select"])(
    "画面幅 760px 未満で %s の文字が 16px（1rem）以上",
    (selector) => {
      expect(narrowFontSize(selector)).toBeGreaterThanOrEqual(16);
    },
  );
});
