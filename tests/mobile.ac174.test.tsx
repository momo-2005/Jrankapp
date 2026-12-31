import { readFileSync } from "node:fs";
import path from "node:path";
import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CategoryView } from "@/components/CategoryView";
import { chartTextSize } from "@/lib/chart";
import { getSeason } from "@/lib/data";
import { LABEL_FONT_SIZE, labelWidth, placeLabels } from "@/lib/labelPlacement";
import { NARROW_QUERY } from "@/lib/media";
import { narrowRules } from "./mobileCss";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn() }), usePathname: () => "/j1" }));

function setWidth(narrow: boolean) {
  vi.stubGlobal(
    "matchMedia",
    vi.fn((query: string) => ({ matches: narrow && query === NARROW_QUERY, media: query, addEventListener: vi.fn(), removeEventListener: vi.fn() })),
  );
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const css = readFileSync(path.join(process.cwd(), "app/globals.css"), "utf8");
const plain = css.replace(/\/\*[\s\S]*?\*\//g, "");
const narrow = narrowRules(css);

/** font-size の値を px にする（rem は 16px） */
const px = (body: string) => {
  const m = body.match(/font-size:\s*([\d.]+)(rem|px)/);
  return m ? parseFloat(m[1]) * (m[2] === "rem" ? 16 : 1) : null;
};

/** `@media (pointer: coarse), (max-width: 759px) { ... }` の中身 */
function touchBlocks(): string[] {
  const head = "@media (pointer: coarse), (max-width: 759px) {";
  const out: string[] = [];
  let from = plain.indexOf(head);
  while (from !== -1) {
    let depth = 0;
    let i = from + head.length - 1;
    for (; i < plain.length; i++) {
      if (plain[i] === "{") depth++;
      else if (plain[i] === "}" && --depth === 0) break;
    }
    out.push(plain.slice(from + head.length, i));
    from = plain.indexOf(head, i);
  }
  return out;
}

// AC174：文字と押す場所の大きさ（spec「全画面共通：スマホの画面」のフェーズ 4）
describe("AC174 文字と押す場所の大きさ", () => {
  it("「指で触る端末では 44px」のブロックは、760px 未満でも端末にかかわらず効く（pointer: coarse だけのブロックは残っていない）", () => {
    expect(plain).not.toMatch(/@media \(pointer: coarse\) \{/);
    const blocks = touchBlocks().join("\n");
    for (const selector of [".tab", ".action-button", ".share-menu-item", ".round-slider button", ".season-select select", ".head-to-head-pick select", ".more-toggle", ".favorite-button", ".site-menu-toggle"]) {
      expect(blocks).toContain(selector);
    }
    expect(blocks).toMatch(/min-height:\s*44px/);
  });

  it("760px 未満では節のスライダーも 44px、表のセル（td.num・成績の表・対戦表）は 14px", () => {
    expect(narrow.get('.round-slider input[type="range"]')).toMatch(/min-height:\s*44px/);
    for (const selector of ["td.num", ".record-table", ".results-grid table"]) expect(px(narrow.get(selector) ?? "")).toBe(14);
  });

  it("12px 未満の文字の指定には、すべて 760px 未満で 12px 以上に上書きするルールがある（読み上げ専用の .visually-hidden は除く）", () => {
    // 760px 未満のブロックの外（ふだんの指定）で 12px 未満のもの
    const outside = plain.replace(/@media \(max-width: 759px\) \{[\s\S]*?\n\}/g, "");
    const tiny: string[] = [];
    for (const m of outside.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
      const size = px(m[2]);
      if (size === null || size >= 12) continue;
      for (const selector of m[1].split(",").map((s) => s.trim())) if (selector !== ".visually-hidden") tiny.push(selector);
    }
    expect(tiny.length).toBeGreaterThan(0);
    for (const selector of tiny) {
      const size = px(narrow.get(selector) ?? "");
      expect({ selector, size: size !== null && size >= 12 }).toEqual({ selector, size: true });
    }
  });

  it("グラフの中の文字：760px 未満では 12px 未満を 12px に、760px 以上はそのまま。略称の幅の見積もりと置き場所も同じ大きさで計算する", () => {
    expect([chartTextSize(10, true), chartTextSize(11, true), chartTextSize(14, true)]).toEqual([12, 12, 14]);
    expect([chartTextSize(10, false), chartTextSize(11, false)]).toEqual([10, 11]);
    expect(LABEL_FONT_SIZE).toBe(11);
    // 全角は文字の大きさ、半角はその 0.6 倍
    expect(labelWidth("FC東京")).toBeCloseTo(11 * 0.6 * 2 + 11 * 2);
    expect(labelWidth("FC東京", 12)).toBeCloseTo(12 * 0.6 * 2 + 12 * 2);
    // 近い 8 か所が全部ふさがっているとき、1 段遠い場所は文字の大きさぶん遠くなる
    const area = { x: 0, y: 0, width: 400, height: 400 };
    const crowd = (size: number) => [
      { id: "a", x: 200, y: 200, r: 6, width: 20, height: size },
      ...[[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]].map(([dx, dy], i) => ({ id: `n${i}`, x: 200 + dx * 18, y: 200 + dy * 18, r: 6, width: 4, height: 4 })),
    ];
    const far11 = placeLabels(crowd(11), area).get("a")!;
    const far12 = placeLabels(crowd(12), area, 12).get("a")!;
    expect(far11.box.height).toBe(11);
    expect(far12.box.height).toBe(12);
  });

  it("推移グラフの右端のクラブ名：760px 未満は 12px、760px 以上は今までどおり 11px", () => {
    const data = getSeason("j1");
    const sizes = () => [...document.querySelectorAll(".end-label")].map((t) => t.getAttribute("font-size"));
    setWidth(true);
    window.history.replaceState(null, "", "/j1");
    render(<CategoryView data={data} />);
    expect(sizes().length).toBeGreaterThan(0);
    expect(new Set(sizes())).toEqual(new Set(["12"]));
    cleanup();
    setWidth(false);
    render(<CategoryView data={data} />);
    expect(new Set(sizes())).toEqual(new Set(["11"]));
  });
});
