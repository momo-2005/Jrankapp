import { render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ClubDetail } from "@/components/ClubDetail";
import { clubMatchRows, clubRecords, streakLabel } from "@/lib/clubDetail";
import type { Club, Match, SeasonData } from "@/lib/types";

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn() }) }));

const club = (id: string): Club => ({
  clubId: id,
  sourceTeamId: `src-${id}`,
  category: "j1",
  name: `${id.toUpperCase()} クラブ`,
  shortName: id.toUpperCase(),
  color: "#B71940",
});

type Result = "W" | "D" | "L" | "-";
/** aa（ホーム）から見たスコア。"-" は未実施 */
const SCORES: Record<Exclude<Result, "-">, [number, number]> = { W: [2, 0], D: [1, 1], L: [0, 1] };

/** 第 1 節から順に aa vs bb。day を渡すとキックオフの日をずらせる */
function season(results: Result[], days: number[] = results.map((_, i) => i * 7)): SeasonData {
  const matches: Match[] = results.map((result, i) => ({
    matchId: `m${String(i + 1).padStart(2, "0")}`,
    round: i + 1,
    kickoff: new Date(Date.UTC(2025, 1, 1 + days[i], 10)).toISOString(),
    homeClubId: "aa",
    awayClubId: "bb",
    status: result === "-" ? "postponed" : "finished",
    homeScore: result === "-" ? null : SCORES[result][0],
    awayScore: result === "-" ? null : SCORES[result][1],
  }));
  return {
    season: "2025",
    category: "j1",
    totalRounds: results.length,
    updatedAt: "2025-12-01T00:00:00.000Z",
    clubs: [club("aa"), club("bb")],
    matches,
  };
}

const recordsOf = (data: SeasonData, clubId = "aa") => clubRecords(clubMatchRows(data, clubId));

/** 記録の欄の [見出し, 値] */
function recordItems() {
  const section = screen.getByRole("region", { name: "記録" });
  return within(section)
    .getAllByRole("term")
    .map((dt) => [dt.textContent, dt.nextElementSibling?.textContent]);
}

// AC32：シーズンの記録
describe("AC32 シーズンの記録", () => {
  it("勝・勝・勝・分・負・負・勝 なら 連勝 3（1〜3）・連敗 2（5〜6）・無敗 4（1〜4）・未勝利 3（4〜6）", () => {
    const data = season(["W", "W", "W", "D", "L", "L", "W"]);
    render(<ClubDetail data={data} club={club("aa")} />);
    expect(recordItems()).toEqual([
      ["最長連勝", "3試合（第1節〜第3節）"],
      ["最長連敗", "2試合（第5節〜第6節）"],
      ["最長無敗", "4試合（第1節〜第4節）"],
      ["最長未勝利", "3試合（第4節〜第6節）"],
      // 失点 0：勝（2-0）の 4 試合。得点 0：負（0-1）の 2 試合
      ["クリーンシート", "4試合"],
      ["無得点", "2試合"],
    ]);
  });

  it("勝ちの無いクラブの最長連勝は「0試合」、1 試合だけなら「1試合（第{節}節）」", () => {
    const data = season(["D", "L", "D"]);
    expect(streakLabel(recordsOf(data).winStreak)).toBe("0試合");
    expect(streakLabel(recordsOf(data).lossStreak)).toBe("1試合（第2節）");
    // 相手側（bb）から見ると、同じ試合が 分・勝・分
    expect(streakLabel(recordsOf(data, "bb").winStreak)).toBe("1試合（第2節）");
  });

  it("同じ長さの記録が複数あれば早い方", () => {
    const data = season(["W", "W", "L", "W", "W"]);
    expect(streakLabel(recordsOf(data).winStreak)).toBe("2試合（第1節〜第2節）");
  });

  it("未実施・延期の試合は数えず、続きとして扱う", () => {
    // 第 3 節は延期のまま。勝・勝・(延期)・勝 は 3 連勝
    const data = season(["W", "W", "-", "W"]);
    expect(streakLabel(recordsOf(data).winStreak)).toBe("3試合（第1節〜第4節）");
    expect(recordsOf(data).cleanSheets).toBe(3);
  });

  it("節ではなくキックオフの早い順に並べる（延期されて最後に行われた第 2 節は最後の試合になる）", () => {
    // キックオフ順：第1節 勝 → 第3節 勝 → 第4節 負 → 第2節 勝
    const data = season(["W", "W", "W", "L"], [0, 30, 7, 14]);
    expect(streakLabel(recordsOf(data).winStreak)).toBe("2試合（第1節〜第3節）");
  });

  it("キックオフが同じなら matchId の昇順に並べる", () => {
    // 3 試合とも同じキックオフ。matchId 順（m01 → m02 → m03）で 勝・負・勝 → 連勝は第1節の 1 試合
    const data = season(["W", "L", "W"], [0, 0, 0]);
    expect(streakLabel(recordsOf(data).winStreak)).toBe("1試合（第1節）");
  });

  it("試合が 1 つも終わっていなければ、すべて 0", () => {
    const data = season(["-", "-"]);
    expect(recordsOf(data)).toMatchObject({ cleanSheets: 0, scoreless: 0, winStreak: { length: 0 } });
  });
});
