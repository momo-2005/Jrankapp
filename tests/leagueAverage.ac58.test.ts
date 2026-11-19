import { describe, expect, it } from "vitest";
import { compareToLeague, computeLeagueAverages } from "@/lib/leagueAverage";
import { opponentSplit } from "@/lib/opponentSplit";
import { computeSituationalRecord } from "@/lib/situational";
import type { Match } from "@/lib/types";
import { match, season } from "./helpers";

const at = (m: Match, kickoffUtc: string): Match => ({ ...m, kickoff: kickoffUtc });

// AC58 の例：a 2–0 b・b 1–1 c・c 0–1 a。d は試合なし
const data = season(["a", "b", "c", "d"], [
  match(1, "a", "b", [2, 0]),
  match(2, "b", "c", [1, 1]),
  match(3, "c", "a", [0, 1]),
]);

describe("AC58 リーグ平均（計算）", () => {
  it("1 試合平均勝ち点は合計 ÷ 合計（8 ÷ 6）、得失点差・記録は試合のあるクラブだけの単純平均", () => {
    const avg = computeLeagueAverages(data);
    expect(avg.pointsPerGame).toBeCloseTo(8 / 6, 10);
    // a +3・b −2・c −1 → 0（d は数えない）
    expect(avg.goalDiff).toBe(0);
    // クリーンシート a 2・b 0・c 0、無得点 a 0・b 1・c 1（d を数えると 2/4 になってしまう）
    expect(avg.records.cleanSheets).toBeCloseTo(2 / 3, 10);
    expect(avg.records.scoreless).toBeCloseTo(2 / 3, 10);
    // 最長連勝 a 2・b 0・c 0
    expect(avg.records.winStreak).toBeCloseTo(2 / 3, 10);
    // 直近 5 試合の勝ち点の合計 a 6・b 1・c 1
    expect(avg.recentPoints).toBeCloseTo(8 / 3, 10);
  });

  it("上位・下位・条件別の各区分は、全クラブのその区分の勝ち点の合計 ÷ 試合数の合計", () => {
    const avg = computeLeagueAverages(data);
    const ids = ["a", "b", "c", "d"];
    const sum = (pick: (id: string) => { played: number; points: number } | undefined) => {
      const t = ids.map(pick).filter((x) => x !== undefined);
      const played = t.reduce((s, x) => s + x.played, 0);
      return played === 0 ? null : t.reduce((s, x) => s + x.points, 0) / played;
    };
    expect(avg.split.upper).toBe(sum((id) => opponentSplit(data, id)?.upper));
    expect(avg.split.lower).toBe(sum((id) => opponentSplit(data, id)?.lower));
    expect(avg.situational.day.weekend).toBe(sum((id) => computeSituationalRecord(data, id)?.day.weekend));
    // helpers の試合は 2026-08-01〜03（土・日・月）の 19:00（日本時間）→ ナイトだけ。デーゲームは 0 試合で null
    expect(avg.situational.time.day).toBeNull();
    expect(avg.situational.time.night).toBeCloseTo(8 / 6, 10);
  });

  it("上位・下位は各クラブから見た相手の側で分ける（例：上位 1〜2 位・下位 3〜4 位）", () => {
    // a は b・c・d に勝ち（9 点）、b は c に勝って d と分け（4 点）、c と d は分け → 順位 a・b・d（2 点）・c（1 点）
    const d2 = season(["a", "b", "c", "d"], [
      match(1, "a", "b", [1, 0]),
      match(1, "c", "d", [0, 0]),
      match(2, "a", "c", [1, 0]),
      match(2, "b", "d", [0, 0]),
      match(3, "a", "d", [1, 0]),
      match(3, "b", "c", [1, 0]),
    ]);
    const avg = computeLeagueAverages(d2);
    // 上位（a・b）が相手：a(vs b 3) b(vs a 0) c(vs a 0, vs b 0) d(vs a 0, vs b 1) → 4 ÷ 6
    expect(avg.split.upper).toBeCloseTo(4 / 6, 10);
    // 下位（d・c）が相手：a(vs c 3, vs d 3) b(vs c 3, vs d 1) c(vs d 1) d(vs c 1) → 12 ÷ 6
    expect(avg.split.lower).toBeCloseTo(12 / 6, 10);
  });

  it("消化済みの試合が無ければどれも null", () => {
    const avg = computeLeagueAverages(season(["a", "b"], [match(1, "a", "b")]));
    expect(avg.pointsPerGame).toBeNull();
    expect(avg.goalDiff).toBeNull();
    expect(avg.records.cleanSheets).toBeNull();
    expect(avg.split.upper).toBeNull();
    expect(avg.situational.rest.short).toBeNull();
  });

  it("compareToLeague は画面の桁に四捨五入してから比べる", () => {
    expect(compareToLeague(1.375, 1.38, 2, true)).toBe("even");
    expect(compareToLeague(3, 1.333, 2, true)).toBe("better");
    expect(compareToLeague(2, 1.5, 1, false)).toBe("worse");
    expect(compareToLeague(1, 1.5, 1, false)).toBe("better");
    expect(compareToLeague(1.2, 1.5, 2, true)).toBe("worse");
    expect(compareToLeague(null, 1.5, 2, true)).toBeNull();
    expect(compareToLeague(1, null, 2, true)).toBeNull();
  });

  it("日本時間のデーゲームがあれば time.day に入る", () => {
    const d3 = season(["a", "b"], [at(match(1, "a", "b", [1, 0]), "2026-08-01T05:00:00Z")]);
    expect(computeLeagueAverages(d3).situational.time.day).toBeCloseTo(3 / 2, 10);
  });
});
