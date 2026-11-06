import { render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { CategoryPageBody } from "@/components/CategoryPageBody";
import { clubMatchRows, clubRecords } from "@/lib/clubDetail";
import { seasonReview } from "@/lib/review";
import { computeStandings } from "@/lib/standings";
import type { SeasonData } from "@/lib/types";
import { match, season } from "./helpers";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn() }) }));

/**
 * 4 クラブ・4 節の過去シーズン（手で計算した各節の順位）
 *   第1節 a 1-0 c / b 0-0 d → a・b・d・c
 *   第2節 a 0-0 b / c 1-0 d → a・c・b・d
 *   第3節 b 3-0 a / c 0-0 d → b・c・a・d
 *   第4節 a 5-0 d / b 0-1 c → a・c・b・d（最終）
 */
function past(): SeasonData {
  return {
    ...season(["a", "b", "c", "d"], [
      match(1, "a", "c", [1, 0]),
      match(1, "b", "d", [0, 0]),
      match(2, "a", "b", [0, 0]),
      match(2, "c", "d", [1, 0]),
      match(3, "b", "a", [3, 0]),
      match(3, "c", "d", [0, 0]),
      match(4, "a", "d", [5, 0]),
      match(4, "b", "c", [0, 1]),
    ]),
    season: "2025",
    totalRounds: 4,
  };
}

const items = () => {
  const region = screen.getByRole("region", { name: "2025 シーズンの振り返り" });
  return Object.fromEntries(
    within(region)
      .getAllByRole("term")
      .map((dt) => [dt.textContent, dt.nextElementSibling!.textContent]),
  );
};

// AC38：シーズンの振り返り
describe("AC38 シーズンの振り返り", () => {
  it("前提：各節の順位が手計算どおり", () => {
    const order = (n: number) => computeStandings(past(), n).map((r) => r.clubId);
    expect([1, 2, 3, 4].map(order)).toEqual([
      ["a", "b", "d", "c"],
      ["a", "c", "b", "d"],
      ["b", "c", "a", "d"],
      ["a", "c", "b", "d"],
    ]);
  });

  it("過去シーズンの画面 1 に「{シーズン表記} シーズンの振り返り」と各項目が出る", () => {
    render(<CategoryPageBody data={past()} />);
    expect(items()).toEqual({
      // 1 位が a・a・b・a
      首位の入れ替わり: "2回",
      最も長く首位: "a FC 3節",
      // a（3→1）と c（4→2）がどちらも 2 上昇 → 最終順位の上の a
      最大の上昇: "a FC 3位（第3節）→ 最終 1位",
      最大の下降: "b FC 1位（第3節）→ 最終 3位",
      // 連勝は a・b・c が 1 試合 → 最終 1 位の a
      最長連勝: "a FC 1試合（第1節）",
      // 無敗は b（第1〜3節）と c（第2〜4節）が 3 試合 → 最終 2 位の c
      最長無敗: "c FC 3試合（第2節〜第4節）",
      最多得点: "a FC 6得点",
      // b と c が 1 失点 → 最終 2 位の c
      最少失点: "c FC 1失点",
      最大点差: "第4節 a FC 5–0 d FC",
    });
  });

  it("最長連勝・最長無敗は画面 3 の記録と同じ値", () => {
    const data = past();
    const review = seasonReview(data)!;
    expect(review.longestUnbeaten.streak).toEqual(clubRecords(clubMatchRows(data, "c")).unbeatenStreak);
    expect(review.longestWinStreak.streak).toEqual(clubRecords(clubMatchRows(data, "a")).winStreak);
  });

  it("最大点差は 5–0・0–5・6–1 なら総得点の多い 6–1。同じならキックオフの早い方", () => {
    const data = season(["a", "b"], [match(1, "a", "b", [5, 0]), match(2, "a", "b", [0, 5]), match(3, "b", "a", [6, 1])]);
    const m = seasonReview(data)!.biggestMargin!;
    expect([m.round, m.homeScore, m.awayScore]).toEqual([3, 6, 1]);
    const same = season(["a", "b"], [match(1, "a", "b", [5, 0]), match(2, "a", "b", [0, 5])]);
    expect(seasonReview(same)!.biggestMargin!.round).toBe(1);
    // finished なのにスコアの無い試合しか無い（異常データ）でも落ちず、最大点差は無し
    const broken = season(["a", "b"], [{ ...match(1, "a", "b", [1, 0]), homeScore: null, awayScore: null }]);
    expect(seasonReview(broken)!.biggestMargin).toBeNull();
  });

  it("上昇・下降が 0 なら「—」", () => {
    // 2 クラブ・1 節だけ：順位が一度も動かない
    const data = { ...season(["a", "b"], [match(1, "a", "b", [1, 0])]), season: "2025" };
    render(<CategoryPageBody data={data} />);
    expect(items()["最大の上昇"]).toBe("—");
    expect(items()["最大の下降"]).toBe("—");
  });

  it("クラブ名は画面 3 へのリンク", () => {
    render(<CategoryPageBody data={past()} />);
    const region = screen.getByRole("region", { name: "2025 シーズンの振り返り" });
    expect(within(region).getAllByRole("link", { name: "a FC" })[0]).toHaveAttribute("href", "/seasons/2025/j1/clubs/a");
  });

  it("現行シーズンの画面 1 には出ない。消化済みの試合が無いシーズンでも出ない", () => {
    const { unmount } = render(<CategoryPageBody data={{ ...past(), season: "2026-2027" }} />);
    expect(screen.queryByRole("region", { name: /シーズンの振り返り/ })).toBeNull();
    unmount();
    render(<CategoryPageBody data={{ ...season(["a", "b"], [match(1, "a", "b")]), season: "2025" }} />);
    expect(screen.queryByRole("region", { name: /シーズンの振り返り/ })).toBeNull();
  });
});
