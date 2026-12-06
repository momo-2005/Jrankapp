import { readFileSync } from "node:fs";
import path from "node:path";
import { render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { computeStandings, lastPlayedRound } from "@/lib/standings";
import type { SeasonData } from "@/lib/types";
import { FIXTURES } from "./uiFixture";

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn() }), usePathname: () => "/" }));
vi.mock("next/server", () => ({ connection: vi.fn(async () => {}) }));

/** 消化済みの試合が無い J3（開幕前） */
const fresh = (base: SeasonData): SeasonData => ({
  ...base,
  matches: base.matches.filter((m) => m.status !== "finished").map((m) => ({ ...m, status: "scheduled" as const })),
});

const data = vi.hoisted(() => ({ current: {} as Record<string, SeasonData> }));
vi.mock("@/lib/data", () => ({
  getSeason: (c: string) => data.current[c],
  getAllSeasons: () => Object.values(data.current),
}));
data.current = { j1: FIXTURES.j1, j2: FIXTURES.j2, j3: fresh(FIXTURES.j3) };

const { default: Home, metadata } = await import("@/app/page");
const layout = await import("@/app/layout");

const open = async () => render(await Home({ searchParams: Promise.resolve({}) } as never));
const group = (name: string) => screen.getByRole("region", { name });

const css = readFileSync(path.join(process.cwd(), "app/globals.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");

// AC142：トップページの見出しと各カテゴリの順位
describe("AC142 トップページの見出しと各カテゴリの順位", () => {
  it("h1 は「Jリーグ 勝ち点・順位推移」の 1 つだけ。J1・J2・J3 のまとまり → 日程・結果の見出しの行 → 日付の切り替え の順", async () => {
    const { container } = await open();
    expect(screen.getAllByRole("heading", { level: 1 }).map((h) => h.textContent)).toEqual(["Jリーグ 勝ち点・順位推移"]);
    const order = [
      ...["J1 2026–27", "J2 2026–27", "J3 2026–27"].map((name) => screen.getByRole("heading", { level: 2, name })),
      container.querySelector(".home-head")!,
      screen.getByRole("navigation", { name: "日付の切り替え" }),
    ];
    for (let i = 1; i < order.length; i++) {
      expect(order[i - 1].compareDocumentPosition(order[i]) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    }
    const head = container.querySelector<HTMLElement>(".home-head")!;
    expect(within(head).getByRole("heading", { level: 2, name: "日程・結果" })).toBeInTheDocument();
    expect(within(head).getByRole("button", { name: "カレンダー" })).toBeInTheDocument();
  });

  it("J1：第 L 節終了時点と、computeStandings の 1〜3 位（順位・クラブ名・勝ち点）。クラブ名は画面 3 へのリンクで前に縦棒", async () => {
    await open();
    const j1 = group("J1 2026–27");
    const round = lastPlayedRound(FIXTURES.j1);
    expect(round).toBeGreaterThan(0);
    expect(within(j1).getByText(`第${round}節終了時点`)).toBeInTheDocument();
    const expected = computeStandings(FIXTURES.j1, round).slice(0, 3);
    const rows = within(j1).getAllByRole("row").slice(1);
    expect(rows).toHaveLength(3);
    rows.forEach((tr, i) => {
      const club = FIXTURES.j1.clubs.find((c) => c.clubId === expected[i].clubId)!;
      const cells = within(tr).getAllByRole("cell").map((td) => td.textContent);
      expect(cells).toEqual([String(expected[i].rank), club.name, String(expected[i].points)]);
      const link = within(tr).getByRole("link", { name: club.name });
      expect(link).toHaveAttribute("href", `/j1/clubs/${club.clubId}`);
      expect(link.previousElementSibling).toHaveClass("club-bar");
    });
    expect(within(j1).getByRole("link", { name: "順位表" })).toHaveAttribute("href", "/j1/standings");
    expect(within(j1).getByRole("link", { name: "勝ち点・順位推移" })).toHaveAttribute("href", "/j1");
  });

  it("開幕前の J3：「開幕前です」とリンク「勝ち点・順位推移」だけで、表と「順位表」のリンクは無い", async () => {
    await open();
    const j3 = group("J3 2026–27");
    expect(within(j3).getByText("開幕前です")).toBeInTheDocument();
    expect(within(j3).queryByRole("table")).toBeNull();
    expect(within(j3).queryByRole("link", { name: "順位表" })).toBeNull();
    expect(within(j3).getAllByRole("link").map((a) => [a.textContent, a.getAttribute("href")])).toEqual([["勝ち点・順位推移", "/j3"]]);
  });

  it("globals.css：.home-categories は 3 列のグリッドで、max-width: 759px の中で 1 列", () => {
    const base = /(?:^|\n)\.home-categories \{([^}]*)\}/.exec(css)![1];
    expect(base).toMatch(/display:\s*grid;/);
    expect(base).toMatch(/grid-template-columns:\s*repeat\(3,/);
    const narrow = [...css.matchAll(/@media \(max-width: 759px\) \{\s*\.home-categories \{([^}]*)\}/g)].map((m) => m[1]).join("");
    expect(narrow).toMatch(/grid-template-columns:\s*minmax\(0, 1fr\);/);
  });

  it("<title> は「TableTrace｜Jリーグ 勝ち点・順位推移」のまま（トップページは layout の title を使う）", () => {
    expect(layout.metadata.title).toBe("TableTrace｜Jリーグ 勝ち点・順位推移");
    expect(metadata).not.toHaveProperty("title");
  });
});
