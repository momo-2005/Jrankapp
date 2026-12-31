import { readFileSync } from "node:fs";
import path from "node:path";
import { render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { SectionTabs } from "@/components/SectionTabs";
import { PAGE_TAB_SHORT_LABELS } from "@/lib/sections";
import { narrowRules } from "./mobileCss";
import { FIXTURES } from "./uiFixture";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  usePathname: () => "/j1/results",
}));

const css = readFileSync(path.join(process.cwd(), "app/globals.css"), "utf8");

// AC163：短いセクションタブ（spec「全画面共通：スマホの画面」のフェーズ 1）
describe("AC163 短いセクションタブ", () => {
  it("各リンクの文字は長い文字のままで、data-short に短い文字がある。今のページだけ aria-current", () => {
    render(<SectionTabs data={FIXTURES.j1} current="results" />);
    const links = within(screen.getByRole("navigation", { name: "表示する内容" })).getAllByRole("link");
    expect(links.map((a) => [a.textContent, a.getAttribute("data-short"), a.getAttribute("aria-current")])).toEqual([
      ["推移グラフ", "グラフ", null],
      ["順位表", "順位表", null],
      ["節ごとの試合", "試合", null],
      ["攻撃と守備", "攻守", null],
      ["対戦表", "対戦表", "page"],
      // 最後は比較ページへの入口（AC176）
      ["データを比較", "比較", null],
    ]);
    // 長い文字は .tab-label の中（760px 未満で隠す対象）
    for (const a of links) expect(a.querySelector(".tab-label")?.textContent).toBe(a.textContent);
  });

  it("短い文字の表は 5 つのページすべてにある", () => {
    expect(PAGE_TAB_SHORT_LABELS).toEqual({
      category: "グラフ",
      standings: "順位表",
      matches: "試合",
      "attack-defense": "攻守",
      results: "対戦表",
    });
  });

  it("globals.css の max-width: 759px の中で、長い文字を隠し ::after で data-short を出し、タブを等分して横スクロールさせない", () => {
    const rules = narrowRules(css);
    expect(rules.get(".section-tabs .tab-label")).toMatch(/display:\s*none/);
    expect(rules.get(".section-tabs .tab::after")).toMatch(/content:\s*attr\(data-short\)/);
    expect(rules.get(".section-tabs .tab")).toMatch(/flex:\s*1 1 0/);
    expect(rules.get(".section-tabs")).toMatch(/overflow-x:\s*visible/);
  });

  it("760px 以上（@media の外）には ::after の短い文字の決まりが無い", () => {
    const outside = css.replace(/\/\*[\s\S]*?\*\//g, "").replace(/@media \(max-width: 759px\) \{[\s\S]*?\n\}/g, "");
    expect(outside).not.toMatch(/data-short/);
  });
});
