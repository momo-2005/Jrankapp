import { describe, expect, it } from "vitest";
import { computeProgress, computeStandings, lastPlayedRound } from "@/lib/standings";
import type { Match } from "@/lib/types";
import { match, season } from "./helpers";

const rowOf = <T extends { clubId: string }>(rows: T[], clubId: string) =>
  rows.find((r) => r.clubId === clubId);

// AC3：postponed / scheduled の試合は勝ち点・試合数に含まれない。
//      後で finished になると、本来の節（round）の時点から集計に含まれる
describe("AC3 未実施の試合", () => {
  const clubs = ["a", "b", "c", "d"];

  it("postponed / scheduled の試合は勝ち点・試合数に含まれない", () => {
    const data = season(clubs, [
      match(1, "a", "b", [1, 0]),
      match(2, "a", "c", undefined, "postponed"),
      match(2, "b", "d", undefined, "scheduled"),
    ]);
    const rows = computeStandings(data, 2);
    expect(rowOf(rows, "a")).toMatchObject({ played: 1, points: 3 });
    expect(rowOf(rows, "b")).toMatchObject({ played: 1, points: 0 });
    expect(rowOf(rows, "c")).toMatchObject({ played: 0, points: 0 });
    expect(rowOf(rows, "d")).toMatchObject({ played: 0, points: 0 });
  });

  it("延期試合が finished になると、本来の節の時点から集計に含まれる", () => {
    const postponed = match(1, "a", "b", undefined, "postponed");
    const later = [match(2, "a", "c", [0, 0]), match(3, "b", "d", [2, 1])];
    const before = season(clubs, [postponed, ...later]);

    // 振替開催で 第 3 節の後に 2-0 で a が勝った（round は本来の 1 のまま）
    const played: Match = { ...postponed, status: "finished", homeScore: 2, awayScore: 0 };
    const after = season(clubs, [played, ...later]);

    expect(rowOf(computeStandings(before, 1), "a")).toMatchObject({ played: 0, points: 0 });
    expect(rowOf(computeStandings(after, 1), "a")).toMatchObject({ played: 1, points: 3 });
    expect(computeProgress(after).map((rows) => rowOf(rows, "a")!.points)).toEqual([3, 4, 4]);

    // 第 1 節時点の順位も変わる：before は全員 0 点で clubId 順（b は 2 位）、after は b が 0-2 負けで最下位
    expect(rowOf(computeStandings(before, 1), "b")).toMatchObject({ rank: 2 });
    expect(rowOf(computeStandings(after, 1), "b")).toMatchObject({ rank: 4, goalDiff: -2 });
  });

  it("消化済みの最大節は finished の試合だけで決まる", () => {
    const data = season(clubs, [
      match(1, "a", "b", [1, 0]),
      match(2, "c", "d", [0, 0]),
      match(3, "a", "d", undefined, "postponed"),
      match(4, "b", "c", undefined, "scheduled"),
    ]);
    expect(lastPlayedRound(data)).toBe(2);
    expect(computeProgress(data)).toHaveLength(2);
  });

  it("試合結果が 1 つも無ければ推移は空", () => {
    const data = season(clubs, [match(1, "a", "b")]);
    expect(lastPlayedRound(data)).toBe(0);
    expect(computeProgress(data)).toEqual([]);
  });
});
