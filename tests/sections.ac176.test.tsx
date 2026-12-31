import { readFileSync } from "node:fs";
import path from "node:path";
import { render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { SectionTabs } from "@/components/SectionTabs";
import type { CategoryPage } from "@/lib/seasons";
import type { SeasonData } from "@/lib/types";
import { narrowRules } from "./mobileCss";
import { FIXTURES, seasonFor } from "./uiFixture";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn() }), usePathname: () => "/j1" }));

const css = readFileSync(path.join(process.cwd(), "app/globals.css"), "utf8");

/** 消化済みの試合が無いデータ（順位表・攻撃と守備のページが無い） */
const fresh = (base: SeasonData): SeasonData => ({
  ...base,
  matches: base.matches.map((m) => ({ ...m, status: "scheduled" as const, homeScore: null, awayScore: null })),
});

const links = () => within(screen.getByRole("navigation", { name: "表示する内容" })).getAllByRole("link");

// AC176：セクションタブの「データを比較」（spec「画面 1：セクションのページ」）
describe("AC176 セクションタブの「データを比較」", () => {
  it.each<[string, SeasonData, CategoryPage]>([
    ["/j1", FIXTURES.j1, "category"],
    ["/j1/standings", FIXTURES.j1, "standings"],
    ["/j1/results", FIXTURES.j1, "results"],
    ["/seasons/2025/j2", { ...seasonFor("j2"), season: "2025" }, "category"],
    ["消化済みの試合が無い /j1", fresh(FIXTURES.j1), "category"],
  ])("%s：最後に「データを比較」（/compare・data-short「比較」・aria-current なし）がある", (_, data, current) => {
    render(<SectionTabs data={data} current={current} />);
    const last = links().at(-1)!;
    expect(last).toHaveTextContent("データを比較");
    expect(last).toHaveAttribute("href", "/compare");
    expect(last).toHaveAttribute("data-short", "比較");
    expect(last).not.toHaveAttribute("aria-current");
    expect(last).toHaveClass("tab");
    expect(last.querySelector(".tab-label")).toHaveTextContent("データを比較");
    // 今のページの印はほかのタブ 1 つだけ
    expect(links().filter((a) => a.getAttribute("aria-current") === "page")).toHaveLength(1);
  });

  it("760px 未満では、ほかのタブと同じく長い文字を隠して data-short の短い文字を出す", () => {
    const rules = narrowRules(css);
    const hide = [...rules].find(([selector]) => selector.includes(".section-tabs") && selector.includes(".tab-label"));
    const short = [...rules].find(([selector]) => selector.includes(".section-tabs") && selector.includes("::after"));
    expect(hide?.[1]).toMatch(/display:\s*none/);
    expect(short?.[1]).toMatch(/content:\s*attr\(data-short\)/);
  });
});
