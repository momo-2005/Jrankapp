import { render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { StandingRow } from "@/lib/types";
import { match, season } from "./helpers";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn() }) }));

// 境目の 2〜3 行目・6〜7 行目の勝ち点を AC157 の数にするため、必要なテストだけ順位表を差し替える
let standingsOverride: StandingRow[] | null = null;
vi.mock("@/lib/standings", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/standings")>();
  return {
    ...actual,
    computeStandings: (...args: Parameters<typeof actual.computeStandings>) =>
      standingsOverride ?? actual.computeStandings(...args),
  };
});

const { categoryRaceStatus, categoryStatus } = await import("@/lib/pageStatus");
const { CategoryPageBody } = await import("@/components/CategoryPageBody");
const { generateMetadata: categoryMetadata } = await import("@/app/[category]/page");
const { getSeason } = await import("@/lib/data");

afterEach(() => {
  standingsOverride = null;
});

const row = (rank: number, clubId: string, points: number): StandingRow => ({
  rank,
  clubId,
  played: 5,
  won: 0,
  drawn: 0,
  lost: 0,
  goalsFor: 0,
  goalsAgainst: 0,
  goalDiff: 0,
  points,
});

const ids = ["x", "a", "b", "e", "f", "c", "d", "g"];

// 第 5 節まで終わり、第 6 節は予定だけ（L＝5）
const fiveRounds = (category: "j1" | "j2" | "j3" = "j2") =>
  season(
    ids,
    [
      match(1, "x", "a", [1, 0]),
      match(2, "x", "b", [1, 0]),
      match(3, "x", "c", [1, 0]),
      match(4, "x", "d", [1, 0]),
      match(5, "x", "e", [1, 0]),
      match(6, "x", "f"),
    ],
    category,
  );

const ac157Table = () => [
  row(1, "x", 13),
  row(2, "a", 11),
  row(3, "b", 10),
  row(4, "e", 9),
  row(5, "f", 9),
  row(6, "c", 8),
  row(7, "d", 8),
  row(8, "g", 2),
];

describe("AC157 境目の文", () => {
  it("現行シーズンの J2・第 5 節終了時点で、自動昇格圏とプレーオフ圏の境目の文を続けて出す", () => {
    standingsOverride = ac157Table();
    expect(categoryRaceStatus(fiveRounds("j2"))).toBe(
      "自動昇格圏の境目は2位のa FC（勝ち点11）と3位のb FC（勝ち点10）で、差は勝ち点1。" +
        "昇格プレーオフ圏の境目は6位のc FC（勝ち点8）と7位のd FC（勝ち点8）で、差は勝ち点0。",
    );
  });

  it("現行シーズンの J1 のデータでは空文字", () => {
    standingsOverride = ac157Table();
    expect(categoryRaceStatus(fiveRounds("j1"))).toBe("");
  });

  it("2025 年の J2 のデータでは空文字", () => {
    standingsOverride = ac157Table();
    expect(categoryRaceStatus({ ...fiveRounds("j2"), season: "2025" })).toBe("");
  });

  it("L＝0 のデータでは空文字", () => {
    expect(categoryRaceStatus(season(ids, [match(1, "x", "a")], "j2"))).toBe("");
  });

  it("/j2 の p.page-status は categoryStatus + categoryRaceStatus", () => {
    window.history.replaceState(null, "", "/j2");
    const data = getSeason("j2");
    const { container } = render(<CategoryPageBody data={data} />);
    expect(container.querySelector("p.page-status")!.textContent).toBe(categoryStatus(data) + categoryRaceStatus(data));
  });

  it("/j1 の p.page-status は categoryStatus だけ", () => {
    window.history.replaceState(null, "", "/j1");
    const data = getSeason("j1");
    const { container } = render(<CategoryPageBody data={data} />);
    expect(container.querySelector("p.page-status")!.textContent).toBe(categoryStatus(data));
  });

  it("/j2 の description に「境目」の文字は入らない", async () => {
    const meta = await categoryMetadata({ params: Promise.resolve({ category: "j2" }), searchParams: Promise.resolve({}) } as never);
    expect(typeof meta.description).toBe("string");
    expect(meta.description as string).not.toContain("境目");
  });
});
