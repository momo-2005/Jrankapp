import { readFileSync } from "node:fs";
import path from "node:path";
import { cleanup, render } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { SEASON } from "@/lib/config";
import type { SeasonData } from "@/lib/types";
import { narrowRules } from "./mobileCss";
import { FIXTURES, seasonFor } from "./uiFixture";

vi.mock("next/navigation", () => ({
  redirect: vi.fn(),
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  usePathname: () => "/j1",
  notFound: vi.fn(() => {
    throw new Error("NOT_FOUND");
  }),
}));

const CURRENT: Record<string, SeasonData> = { j1: FIXTURES.j1, j2: FIXTURES.j2, j3: FIXTURES.j3 };
const PAST: Record<string, Partial<Record<string, SeasonData>>> = {
  "2025": { j1: { ...seasonFor("j1"), season: "2025" }, j2: { ...seasonFor("j2"), season: "2025" } },
};

vi.mock("@/lib/data", () => ({
  isCategory: (v: string) => v === "j1" || v === "j2" || v === "j3",
  getSeason: (c: string) => CURRENT[c],
  getPastSeason: (s: string, c: string) => PAST[s]?.[c],
  getPastSeasonsOf: () => [],
  getAnySeason: (s: string, c: string) => (s === SEASON ? CURRENT[c] : PAST[s]?.[c]),
}));

const chart = await import("@/app/[category]/page");
const standings = await import("@/app/[category]/standings/page");
const results = await import("@/app/[category]/results/page");
const pastChart = await import("@/app/seasons/[season]/[category]/page");

const params = (p: Record<string, string>) => ({ params: Promise.resolve(p), searchParams: Promise.resolve({}) }) as never;
const css = readFileSync(path.join(process.cwd(), "app/globals.css"), "utf8");

/** .page-top の子の並び（クラス名か要素名）と、見出しの行の中の部品 */
function topShape(container: HTMLElement) {
  const top = container.querySelector(".page-top")!;
  return {
    children: [...top.children].map((e) => e.className || e.tagName.toLowerCase()),
    head: [...top.querySelector(".page-head")!.children].map((e) => e.className || e.tagName.toLowerCase()),
    tools: [...top.querySelector(".page-head-tools")!.children].map((e) => e.className),
  };
}

const SHAPE = {
  children: ["page-head", "page-status", "tabs category-tabs", "tabs section-tabs"],
  head: ["h1", "page-head-tools"],
  tools: ["season-select", "share"],
};

beforeEach(() => {
  window.history.replaceState(null, "", "/j1");
  window.sessionStorage.clear();
});

// AC160：スマホの上部の並び（spec「全画面共通：スマホの画面」のフェーズ 1）
describe("AC160 スマホの上部の並び", () => {
  it.each([
    ["/j1", () => chart.default(params({ category: "j1" }))],
    ["/j2", () => chart.default(params({ category: "j2" }))],
    ["/j3", () => chart.default(params({ category: "j3" }))],
    ["/j1/standings", () => standings.default(params({ category: "j1" }))],
    ["/j1/results", () => results.default(params({ category: "j1" }))],
    ["/seasons/2025/j1", () => pastChart.default(params({ season: "2025", category: "j1" }))],
  ])("%s：上の部分は .page-top 1 つにまとまり、HTML の順は 見出しの行（見出し・シーズン選択・共有）→ 状況の文 → カテゴリタブ → セクションタブ", async (_, page) => {
    const { container } = render(await page());
    expect(container.querySelectorAll(".page-top")).toHaveLength(1);
    expect(topShape(container)).toEqual(SHAPE);
    cleanup();
  });

  it("globals.css の max-width: 759px の中で、.page-top をグリッドにし、見出し → カテゴリタブ・シーズン選択・共有 → 状況の文 → セクションタブ の順に置く", () => {
    const rules = narrowRules(css);
    const top = rules.get(".page-top")!;
    expect(top).toMatch(/display:\s*grid/);
    const areas = [...top.matchAll(/"([^"]+)"/g)].map((m) => m[1].trim());
    expect(areas).toEqual(["head head head", "cat season share", "status status status", "section section section"]);
    expect(rules.get(".page-top > .page-head")).toMatch(/display:\s*contents/);
    expect(rules.get(".page-top > .page-head > .page-head-tools")).toMatch(/display:\s*contents/);
    expect(rules.get(".page-top > .page-head > h1")).toMatch(/grid-area:\s*head/);
    expect(rules.get(".page-top > .page-head > h1")).toMatch(/font-size:\s*1\.125rem/);
    expect(rules.get(".page-top > .tabs.category-tabs")).toMatch(/grid-area:\s*cat/);
    expect(rules.get(".page-top .page-head-tools > .season-select")).toMatch(/grid-area:\s*season/);
    expect(rules.get(".page-top .page-head-tools > .share")).toMatch(/grid-area:\s*share/);
    expect(rules.get(".page-top > .tabs.section-tabs")).toMatch(/grid-area:\s*section/);
  });

  it("状況の文は 760px 未満で 1 行（nowrap・末尾は「…」）にし、文字は 0.75rem 以上。HTML には全文がある", async () => {
    const status = narrowRules(css).get(".page-top > p.page-status")!;
    expect(status).toMatch(/white-space:\s*nowrap/);
    expect(status).toMatch(/text-overflow:\s*ellipsis/);
    expect(status).toMatch(/overflow:\s*hidden/);
    const size = Number(status.match(/font-size:\s*([\d.]+)rem/)![1]);
    expect(size).toBeGreaterThanOrEqual(0.75);
    const { container } = render(await chart.default(params({ category: "j1" })));
    expect(container.querySelector("p.page-status")!.textContent).toMatch(/^第\d+節終了時点の首位は.+。$/);
  });

  it("760px 以上（@media の外）には .page-top の決まりが無い（広い画面の見た目は変えない）", () => {
    const outside = css.replace(/\/\*[\s\S]*?\*\//g, "").replace(/@media \(max-width: 759px\) \{[\s\S]*?\n\}/g, "");
    expect(outside).not.toMatch(/\.page-top/);
  });
});
