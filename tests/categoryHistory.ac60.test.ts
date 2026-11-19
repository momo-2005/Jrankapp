import { describe, expect, it } from "vitest";
import { categoryRankSeries } from "@/lib/categoryHistory";
import type { SeasonTrend } from "@/lib/seasonTrends";
import { SEASONS } from "@/lib/seasons";
import type { Category } from "@/lib/types";

const trend = (season: string, category: Category, rank: number | null, opts: Partial<SeasonTrend> = {}): SeasonTrend => ({
  season,
  category,
  played: rank === null ? 0 : 30,
  scored: null,
  conceded: null,
  won: 0,
  drawn: 0,
  lost: 0,
  goalDiff: 0,
  points: 0,
  rank,
  round: 38,
  settled: true,
  ...opts,
});

// AC60 の例
const trends = [
  trend("2021", "j3", 2),
  trend("2023", "j3", 1),
  trend("2024", "j2", 3),
  trend("2025", "j1", 10),
  trend("2026-2027", "j1", 5, { settled: false, round: 14 }),
];

describe("AC60 所属カテゴリと順位の推移（計算）", () => {
  it("横軸はサイトの全シーズン（古い順）", () => {
    expect(categoryRankSeries(trends).seasons).toEqual([...SEASONS].reverse());
    expect(categoryRankSeries(trends).seasons).toEqual(["2020", "2021", "2022", "2023", "2024", "2025", "2026-2027"]);
  });

  it("縦の位置は 2021＝44・2023＝43・2024＝23・2025＝10・現行＝5。2020・2022 には点が無い", () => {
    const { seasons, points } = categoryRankSeries(trends);
    const y = Object.fromEntries(seasons.map((s, i) => [s, points[i]?.y ?? null]));
    expect(y).toEqual({ "2020": null, "2021": 44, "2022": null, "2023": 43, "2024": 23, "2025": 10, "2026-2027": 5 });
  });

  it("線は 2023–2024・2024–2025・2025–現行の 3 本だけ（2021–2023 は結ばない）", () => {
    const { seasons, segments } = categoryRankSeries(trends);
    expect(segments.map(([a, b]) => `${seasons[a]}-${seasons[b]}`)).toEqual([
      "2023-2024",
      "2024-2025",
      "2025-2026-2027",
    ]);
  });

  it("現行シーズンは途中で「2026–27 J1 5位（第14節時点）」、2024 年は「2024 J2 3位」", () => {
    const { seasons, points } = categoryRankSeries(trends);
    const at = (s: string) => points[seasons.indexOf(s)]!;
    expect(at("2026-2027").partial).toBe(true);
    expect(at("2026-2027").label).toBe("2026–27 J1 5位（第14節時点）");
    expect(at("2024").partial).toBe(false);
    expect(at("2024").label).toBe("2024 J2 3位");
  });

  it("試合数 0 のシーズンは点を打たない（線もそこで切れる）", () => {
    const { points, segments } = categoryRankSeries([trend("2025", "j1", 3), trend("2026-2027", "j1", null)]);
    expect(points.filter(Boolean)).toHaveLength(1);
    expect(segments).toEqual([]);
  });
});
