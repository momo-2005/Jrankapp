import { readFileSync } from "node:fs";
import path from "node:path";
import { render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { PAST_SEASONS } from "@/lib/config";
import { seasonLabel } from "@/lib/seasons";
import type { SeasonData } from "@/lib/types";
import { FIXTURES, seasonFor } from "./uiFixture";

/** 消化済みの試合が無い J3（開幕前。順位表のページが無い） */
const fresh = (base: SeasonData): SeasonData => ({
  ...base,
  matches: base.matches.filter((m) => m.status !== "finished").map((m) => ({ ...m, status: "scheduled" as const })),
});

vi.mock("@/lib/data", () => {
  const CURRENT: Record<string, SeasonData> = { j1: FIXTURES.j1, j2: FIXTURES.j2, j3: fresh(FIXTURES.j3) };
  // 2021 は J1 のデータが無く、J2 から始まる
  const PAST: Record<string, Partial<Record<string, SeasonData>>> = {
    "2025": { j1: { ...seasonFor("j1"), season: "2025" } },
    "2024": { j1: { ...seasonFor("j1"), season: "2024" } },
    "2023": { j1: { ...seasonFor("j1"), season: "2023" } },
    "2022": { j1: { ...seasonFor("j1"), season: "2022" } },
    "2021": { j2: { ...seasonFor("j2"), season: "2021" } },
    "2020": { j1: { ...seasonFor("j1"), season: "2020" } },
  };
  return { getSeason: (c: string) => CURRENT[c], getPastSeason: (s: string, c: string) => PAST[s]?.[c] };
});

const { SiteFooterNav } = await import("@/components/SiteFooterNav");

/** まとまりの名前 → そのリンクの [文字, href] */
function groups(): Record<string, [string, string | null][]> {
  const nav = screen.getByRole("navigation", { name: "サイトマップ" });
  return Object.fromEntries(
    [...nav.querySelectorAll(".footer-nav-group")].map((g) => [
      g.querySelector(".footer-nav-title")!.textContent,
      within(g as HTMLElement).getAllByRole("link").map((a) => [a.textContent ?? "", a.getAttribute("href")]),
    ]),
  );
}

// AC141：フッターのサイトマップ
describe("AC141 フッターのサイトマップ", () => {
  it("4 つのまとまりがこの順で、名前は見出し要素ではない", () => {
    render(<SiteFooterNav />);
    expect(Object.keys(groups())).toEqual(["2026–27 シーズン", "カップ戦", "過去のシーズン", "ほかのページ"]);
    expect(screen.queryAllByRole("heading")).toHaveLength(0);
  });

  it("現行シーズン：カテゴリごとに 勝ち点・順位推移・順位表・対戦表。開幕前の J3 には順位表が無い", () => {
    render(<SiteFooterNav />);
    expect(groups()["2026–27 シーズン"]).toEqual([
      ["J1 勝ち点・順位推移", "/j1"],
      ["J1 順位表", "/j1/standings"],
      ["J1 対戦表", "/j1/results"],
      ["J2 勝ち点・順位推移", "/j2"],
      ["J2 順位表", "/j2/standings"],
      ["J2 対戦表", "/j2/results"],
      ["J3 勝ち点・順位推移", "/j3"],
      ["J3 対戦表", "/j3/results"],
    ]);
  });

  it("カップ戦は CUP_IDS の順、過去のシーズンは新しい順で最初にデータのあるカテゴリ、ほかのページ", () => {
    render(<SiteFooterNav />);
    const g = groups();
    expect(g["カップ戦"]).toEqual([
      ["天皇杯", "/cups/emperors"],
      ["ルヴァンカップ", "/cups/levain"],
      ["ACLE", "/cups/acle"],
      ["ACL2", "/cups/acl2"],
    ]);
    const seasons = Object.keys(PAST_SEASONS).sort().reverse();
    expect(g["過去のシーズン"].map(([name]) => name)).toEqual(seasons.map(seasonLabel));
    expect(g["過去のシーズン"][0]).toEqual(["2025", "/seasons/2025/j1"]);
    expect(g["過去のシーズン"].find(([name]) => name === "2021")).toEqual(["2021", "/seasons/2021/j2"]);
    expect(g["ほかのページ"]).toEqual([
      ["日程・結果", "/schedule"],
      ["データを比較", "/compare"],
      ["設定", "/settings"],
    ]);
  });

  it("どのリンクにも target が無い", () => {
    render(<SiteFooterNav />);
    const links = within(screen.getByRole("navigation", { name: "サイトマップ" })).getAllByRole("link");
    for (const a of links) expect(a).not.toHaveAttribute("target");
  });

  it("ルートの layout のフッターで、3 つの段落より上にある（404 を含むどのページにも出る）", () => {
    const layout = readFileSync(path.join(process.cwd(), "app/layout.tsx"), "utf8");
    const footer = layout.slice(layout.indexOf('<footer className="site-footer">'));
    expect(footer.indexOf("<SiteFooterNav />")).toBeGreaterThan(-1);
    expect(footer.indexOf("<SiteFooterNav />")).toBeLessThan(footer.indexOf("<p>"));
  });
});
