import { describe, expect, it } from "vitest";
import { findSimilarPastClubs, similarPastStats } from "@/lib/similarPast";
import { computeStandings } from "@/lib/standings";
import type { Category, Match, SeasonData } from "@/lib/types";
import { club, match } from "./helpers";

function seasonOf(
  seasonId: string,
  clubIds: string[],
  matches: Match[],
  { category = "j1", totalRounds = 38 }: { category?: Category; totalRounds?: number } = {},
): SeasonData {
  return {
    season: seasonId,
    category,
    totalRounds,
    updatedAt: "2026-10-22T06:00:00+09:00",
    clubs: clubIds.map((id) => club(id, category)),
    matches,
  };
}

/**
 * 20 クラブのシーズン。points で指定したクラブが、残りの「負け役」（s01〜）相手の勝ち・引き分けで
 * 第 1〜10 節のうちにその勝ち点になる（勝ち 3・分け 1）。負け役は勝ち点がほとんど増えない。
 */
function league(
  seasonId: string,
  points: Record<string, number>,
  opts: { category?: Category; totalRounds?: number; size?: number; extra?: Match[]; scheduled?: boolean } = {},
): SeasonData {
  const named = Object.keys(points);
  const size = opts.size ?? 20;
  const sinks = Array.from({ length: size - named.length }, (_, i) => `s${String(i + 1).padStart(2, "0")}`);
  const matches: Match[] = [];
  let k = 0;
  const nextSink = () => sinks[k++ % sinks.length];
  for (const id of named) {
    const p = points[id];
    for (let i = 0; i < Math.floor(p / 3); i++) matches.push(match((matches.length % 10) + 1, id, nextSink(), [1, 0]));
    for (let i = 0; i < p % 3; i++) matches.push(match((matches.length % 10) + 1, id, nextSink(), [0, 0]));
  }
  // 第 10 節に負け役どうしの引き分けを 1 つ入れ、消化済みの最大節を必ず 10 以上にする
  matches.push(match(10, sinks[sinks.length - 1], sinks[sinks.length - 2], [0, 0]));
  if (opts.scheduled) matches.push(match(11, sinks[0], sinks[1]));
  matches.push(...(opts.extra ?? []));
  return seasonOf(seasonId, [...named, ...sinks], matches, opts);
}

/** n 個の上位クラブ（勝ち点 from, from+1, …） */
const above = (prefix: string, n: number, from: number) =>
  Object.fromEntries(Array.from({ length: n }, (_, i) => [`${prefix}${i + 1}`, from + i]));

// 見ているシーズン：今季 J1・20 クラブ。x は第 10 節終了時点で勝ち点 18（最後の勝ちが第 10 節）
const current = league("2026-2027", { x: 18 });

const past = [
  // 2021：t1・t2 が上、a（20）が 3 位、b2（15）は範囲外
  league("2021", { ...above("t", 2, 27), a: 20, b2: 15 }),
  // 2024：5 クラブ（24〜28）と e（21。範囲外）が上、b（16）が 7 位
  league("2024", { ...above("u", 5, 24), b: 16, e: 21 }),
  // 2025：12 クラブ（w の 23 と 25〜35）が上。c は第 10 節で 18（13 位）だが、第 11・12 節に勝って 24 点になり w を抜いて最終 12 位
  league("2025", { ...above("v", 11, 25), w: 23, c: 18 }, {
    extra: [match(11, "c", "s01", [1, 0]), match(12, "c", "s02", [1, 0])],
  }),
  // 対象外：18 クラブのシーズン
  league("2022", { y1: 18 }, { size: 18 }),
  // 対象外：試合が残っているシーズン
  league("2023", { y2: 18 }, { scheduled: true }),
  // 対象外：別カテゴリ
  league("2024", { y3: 18 }, { category: "j2" }),
  // 対象外：全節数が L より少ない
  league("2020", { y4: 18 }, { totalRounds: 9 }),
];

describe("AC54 過去の似た勝ち点のクラブ（計算）", () => {
  it("前提：x は第 10 節で 18 点、2025 の c は第 10 節 13 位・最終 12 位", () => {
    expect(computeStandings(current, 10).find((r) => r.clubId === "x")!.points).toBe(18);
    const s2025 = past[2];
    expect(computeStandings(s2025, 10).find((r) => r.clubId === "c")!.rank).toBe(13);
    expect(computeStandings(s2025, 12).find((r) => r.clubId === "c")!.rank).toBe(12);
  });

  it("同じカテゴリ・同じクラブ数・全試合終了の過去シーズンで、第 10 節に 16〜20 点のクラブだけが集まる", () => {
    const result = findSimilarPastClubs(current, "x", [current, ...past])!;
    expect(result.round).toBe(10);
    expect(result.points).toBe(18);
    expect(result.seasons).toEqual(["2021", "2024", "2025"]);
    expect(result.clubs).toEqual([
      { season: "2021", clubId: "a", pointsAtRound: 20, finalRank: 3 },
      { season: "2024", clubId: "b", pointsAtRound: 16, finalRank: 7 },
      { season: "2025", clubId: "c", pointsAtRound: 18, finalRank: 12 },
    ]);
    expect(similarPastStats(result.clubs)).toEqual({ count: 3, average: 7.3, best: 3, worst: 12 });
  });

  it("並びは最終順位の昇順、同じならシーズンの古い順", () => {
    // 4 クラブ・第 1 節だけ。x は 3 点 → 1〜5 点が範囲。過去 2 シーズンとも a が 1 位、b が 2 位
    const cur = seasonOf("2026-2027", ["x", "p", "q", "r"], [match(1, "x", "p", [1, 0])]);
    const mk = (id: string) =>
      seasonOf(id, ["a", "b", "s", "t"], [match(1, "a", "s", [2, 0]), match(1, "b", "t", [1, 0])]);
    const result = findSimilarPastClubs(cur, "x", [mk("2025"), cur, mk("2024")])!;
    expect(result.seasons).toEqual(["2024", "2025"]);
    expect(result.clubs.map((c) => `${c.season}:${c.clubId}:${c.finalRank}`)).toEqual([
      "2024:a:1",
      "2025:a:1",
      "2024:b:2",
      "2025:b:2",
    ]);
  });

  it("消化済みの試合が無ければ null。比べられるシーズンが無ければ seasons も clubs も空", () => {
    const empty = seasonOf("2026-2027", ["x", "p"], [match(1, "x", "p")]);
    expect(findSimilarPastClubs(empty, "x", [empty, ...past])).toBeNull();
    expect(findSimilarPastClubs(current, "x", [current])).toEqual({ round: 10, points: 18, seasons: [], clubs: [] });
    expect(similarPastStats([])).toBeNull();
  });
});
