import { describe, expect, it } from "vitest";
import { computeProgress, computeStandings } from "@/lib/standings";
import { match, season } from "./helpers";

// AC1：第 1〜3 節で 勝・分・負 のとき、各節終了時点の累積勝ち点が 3 → 4 → 4 になる
describe("AC1 勝ち点の計算", () => {
  const data = season(
    ["kashima", "urawa", "gamba", "kobe"],
    [
      match(1, "kashima", "urawa", [2, 0]), // 勝
      match(1, "gamba", "kobe", [1, 1]),
      match(2, "gamba", "kashima", [1, 1]), // 分
      match(2, "urawa", "kobe", [0, 3]),
      match(3, "kashima", "kobe", [0, 1]), // 負
      match(3, "urawa", "gamba", [2, 2]),
    ],
  );

  const pointsOf = (round: number, clubId: string) =>
    computeStandings(data, round).find((row) => row.clubId === clubId)!.points;

  it("勝・分・負 で累積勝ち点が 3 → 4 → 4 になる", () => {
    expect([1, 2, 3].map((r) => pointsOf(r, "kashima"))).toEqual([3, 4, 4]);
  });

  it("computeProgress の節ごとの推移も 3 → 4 → 4 になる", () => {
    const progress = computeProgress(data);
    expect(progress).toHaveLength(3);
    expect(progress.map((rows) => rows.find((row) => row.clubId === "kashima")!.points)).toEqual([
      3, 4, 4,
    ]);
  });

  it("勝分負・得失点も数える（勝ち点 = 勝×3 + 分×1）", () => {
    const row = computeStandings(data, 3).find((r) => r.clubId === "kashima")!;
    expect(row).toMatchObject({
      played: 3,
      won: 1,
      drawn: 1,
      lost: 1,
      goalsFor: 3,
      goalsAgainst: 2,
      goalDiff: 1,
      points: 4,
    });
  });

  it("試合数 0 のクラブも順位表に含まれる", () => {
    const rows = computeStandings(season(["a", "b", "c"], [match(1, "a", "b", [1, 0])]), 1);
    expect(rows.map((r) => r.clubId).sort()).toEqual(["a", "b", "c"]);
    expect(rows.find((r) => r.clubId === "c")).toMatchObject({ played: 0, points: 0 });
  });
});
