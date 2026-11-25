import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { CupData, CupMatch } from "@/lib/types";

// AC114 カップ戦はラウンドごとに矢印で切り替える（spec 4 章 画面 6「ラウンドの切り替え」）

vi.mock("next/navigation", () => ({
  notFound: vi.fn(() => {
    throw new Error("NOT_FOUND");
  }),
  redirect: vi.fn(),
  usePathname: () => "/cups/emperors",
}));

const match = (id: string, round: number, kickoff: string, finished: boolean): CupMatch => ({
  matchId: id,
  round,
  kickoff,
  homeTeamId: "137708",
  awayTeamId: "999001",
  status: finished ? "finished" : "scheduled",
  homeScore: finished ? 1 : null,
  awayScore: finished ? 0 : null,
  decidedBy: finished ? "regular" : null,
});

const teams = [
  { teamId: "137708", name: "Kashiwa Reysol", clubId: "kashiwa" },
  { teamId: "999001", name: "Kyoto Sangyo University" },
];

// 最後に終わった試合は 32（3回戦）。準決勝はまだ
const EMPERORS: CupData = {
  cup: "emperors",
  season: "2026",
  updatedAt: "2026-11-20T00:00:00.000Z",
  teams,
  matches: [
    match("S1", 150, "2026-11-16T05:00:00Z", false),
    match("R32a", 32, "2026-09-23T05:00:00Z", true),
    match("R32b", 32, "2026-09-23T10:00:00Z", true),
    match("R1", 1, "2026-08-19T10:00:00Z", true),
  ],
};

// 終わった試合が無い大会
const ACLE: CupData = {
  cup: "acle",
  season: "2026-2027",
  updatedAt: "2026-11-20T00:00:00.000Z",
  teams,
  matches: [match("A2", 2, "2026-10-01T10:00:00Z", false), match("A1", 1, "2026-09-16T10:00:00Z", false)],
};

vi.mock("@/lib/cupData", () => ({
  getCupData: (cup: string, season: string) =>
    ({ "emperors:2026": EMPERORS, "acle:2026-2027": ACLE } as Record<string, CupData | undefined>)[`${cup}:${season}`],
  getClubEntries: () => [],
}));

const page = await import("@/app/cups/[cupId]/page");
const params = <T extends object>(p: T) => ({ params: Promise.resolve(p) }) as never;

const nav = () => screen.getByRole("navigation", { name: "ラウンドの切り替え" });
const shownRound = () => screen.getByRole("heading", { level: 2 }).textContent;
const shownMatches = () => [...document.querySelectorAll<HTMLElement>("li[data-match-id]")].map((li) => li.dataset.matchId);

describe("AC114 カップ戦はラウンドごとに矢印で切り替える", () => {
  it("初めは最後に終わった試合のラウンド（3回戦）だけが出て、左右に前後のラウンドの名前の矢印がある", async () => {
    render(await page.default(params({ cupId: "emperors" })));

    expect(nav()).toContainElement(screen.getByRole("heading", { level: 2 }));
    expect(shownRound()).toBe("3回戦");
    expect(shownMatches()).toEqual(["R32a", "R32b"]);

    const prev = screen.getByRole("button", { name: "前のラウンド 1回戦" });
    const next = screen.getByRole("button", { name: "次のラウンド 準決勝" });
    expect(prev).toHaveTextContent("‹ 1回戦");
    expect(next).toHaveTextContent("準決勝 ›");
    // 矢印は文字と別の要素で、読み上げない
    expect(prev.querySelector(".home-date-arrow")).toHaveAttribute("aria-hidden");
    expect(next.querySelector(".home-date-arrow")).toHaveAttribute("aria-hidden");
  });

  it("右を押すと準決勝とその試合だけになり、右の矢印は出なくなる", async () => {
    render(await page.default(params({ cupId: "emperors" })));

    fireEvent.click(screen.getByRole("button", { name: "次のラウンド 準決勝" }));
    expect(shownRound()).toBe("準決勝");
    expect(shownMatches()).toEqual(["S1"]);
    expect(screen.queryByRole("button", { name: /^次のラウンド / })).toBeNull();
    expect(screen.getByRole("button", { name: "前のラウンド 3回戦" })).toBeInTheDocument();
    // 押したボタンが消えるので、フォーカスはラウンドの名前へ移る
    expect(screen.getByRole("heading", { level: 2 })).toHaveFocus();
    // 場所は空けたまま（真ん中の位置を動かさない）
    expect(nav().children).toHaveLength(3);
  });

  it("1回戦では左の矢印が出ない", async () => {
    render(await page.default(params({ cupId: "emperors" })));

    fireEvent.click(screen.getByRole("button", { name: "前のラウンド 1回戦" }));
    expect(shownRound()).toBe("1回戦");
    expect(shownMatches()).toEqual(["R1"]);
    expect(screen.queryByRole("button", { name: /^前のラウンド / })).toBeNull();
    expect(screen.getByRole("button", { name: "次のラウンド 3回戦" })).toBeInTheDocument();
    expect(nav().children).toHaveLength(3);
  });

  it("終わった試合が無い大会は最初のラウンドから出る", async () => {
    render(await page.default(params({ cupId: "acle" })));

    expect(shownRound()).toBe("リーグステージ 第1節");
    expect(shownMatches()).toEqual(["A1"]);
    expect(screen.queryByRole("button", { name: /^前のラウンド / })).toBeNull();
  });
});
