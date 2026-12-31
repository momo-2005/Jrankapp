import { readFileSync } from "node:fs";
import path from "node:path";
import { render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { StandingRow } from "@/lib/types";
import { match, season } from "./helpers";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn() }) }));

// 同順位（rank が同じ行）は computeStandings の実データでは作れないので、必要なテストだけ順位表を差し替える
let standingsOverride: StandingRow[] | null = null;
vi.mock("@/lib/standings", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/standings")>();
  return {
    ...actual,
    computeStandings: (...args: Parameters<typeof actual.computeStandings>) =>
      standingsOverride ?? actual.computeStandings(...args),
  };
});

const { categoryStatus } = await import("@/lib/pageStatus");
const { CategoryPageBody } = await import("@/components/CategoryPageBody");
const { getSeason } = await import("@/lib/data");

afterEach(() => {
  standingsOverride = null;
});

const row = (rank: number, clubId: string, points: number): StandingRow => ({
  rank,
  clubId,
  played: 3,
  won: 0,
  drawn: 0,
  lost: 0,
  goalsFor: 0,
  goalsAgainst: 0,
  goalDiff: 0,
  points,
});

// 第 3 節まで終わったデータ：a は 3 勝（勝ち点 9）、b・c は 2 勝 1 分（勝ち点 7）
const threeRounds = () =>
  season(
    ["a", "b", "c", "d", "e", "f"],
    [
      match(1, "a", "d", [1, 0]),
      match(1, "b", "e", [2, 0]),
      match(1, "c", "f", [1, 0]),
      match(2, "a", "e", [1, 0]),
      match(2, "b", "c", [0, 0]),
      match(2, "d", "f", [0, 0]),
      match(3, "a", "f", [1, 0]),
      match(3, "b", "d", [1, 0]),
      match(3, "c", "e", [1, 0]),
      match(4, "a", "b"),
    ],
  );

describe("AC127 画面 1 の状況の文", () => {
  it("L＝0 のデータで「J1 2026–27 シーズンは開幕前です。」", () => {
    expect(categoryStatus(season(["a", "b", "c"], [match(1, "a", "b")]))).toBe("J1 2026–27 シーズンは開幕前です。");
  });

  it("過去シーズンでも L＝0 なら開幕前の文", () => {
    const data = { ...season(["a", "b", "c"], [match(1, "a", "b")], "j2"), season: "2025" };
    expect(categoryStatus(data)).toBe("J2 2025 シーズンは開幕前です。");
  });

  it("現行シーズン・第 3 節終了時点で、同順位は rank の数をそのまま出す", () => {
    standingsOverride = [row(1, "a", 9), row(2, "b", 7), row(2, "c", 7), row(4, "d", 1)];
    expect(categoryStatus(threeRounds())).toBe(
      "第3節終了時点の首位はa FC（勝ち点9）、2位はb FC（勝ち点7）、2位はc FC（勝ち点7）。",
    );
  });

  it("現行シーズン・実際の順位表（computeStandings）から上位 3 行を出す", () => {
    // b は c より得失点差が多いので 2 位
    expect(categoryStatus(threeRounds())).toBe(
      "第3節終了時点の首位はa FC（勝ち点9）、2位はb FC（勝ち点7）、3位はc FC（勝ち点7）。",
    );
  });

  it("2025 年のデータは「最終順位は1位が…、2位が…、3位が…。」", () => {
    const data = { ...threeRounds(), season: "2025" };
    expect(categoryStatus(data)).toBe("最終順位は1位がa FC（勝ち点9）、2位がb FC（勝ち点7）、3位がc FC（勝ち点7）。");
  });

  it("画面 1 の .page-head のすぐ次の要素が p.page-status で、中身が categoryStatus の文", () => {
    window.history.replaceState(null, "", "/j1");
    const data = getSeason("j1");
    const { container } = render(<CategoryPageBody data={data} />);
    const next = container.querySelector(".category-page .page-top > .page-head")!.nextElementSibling!;
    expect(next.tagName).toBe("P");
    expect(next.className).toBe("page-status");
    expect(next.textContent).toBe(categoryStatus(data));
  });

  it("globals.css の .page-status は font-size: 0.875rem・color: var(--ink-muted)", () => {
    const css = readFileSync(path.join(process.cwd(), "app/globals.css"), "utf8");
    const rule = [...css.matchAll(/([^{}]+)\{([^}]*)\}/g)].find((m) => m[1].replace(/\/\*[\s\S]*?\*\//g, "").trim() === ".page-status")![2];
    expect(rule).toMatch(/font-size:\s*0\.875rem;/);
    expect(rule).toMatch(/color:\s*var\(--ink-muted\);/);
  });
});
