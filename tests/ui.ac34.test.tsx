import { render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ClubDetail } from "@/components/ClubDetail";
import { remainingSchedule, remainingScheduleLabel } from "@/lib/clubDetail";
import { computeStandings } from "@/lib/standings";
import type { Match } from "@/lib/types";
import { club, match, season } from "./helpers";

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn() }) }));

const ids = ["c01", "c02", "c03", "c04", "c05", "c06", "c07", "c08", "c09", "c10"];

/** 第 1 節の点差で c01〜c10 を 1〜10 位に並べ、そのあとに残りの試合 extra を足す */
function ranked(extra: Match[]) {
  return season(ids, [
    match(1, "c01", "c10", [9, 0]),
    match(1, "c02", "c09", [7, 0]),
    match(1, "c03", "c08", [5, 0]),
    match(1, "c04", "c07", [3, 0]),
    match(1, "c05", "c06", [1, 0]),
    ...extra,
  ]);
}

const scheduleItem = () => screen.queryByText("残り日程の難しさ")?.parentElement ?? null;
const scheduleText = () => within(scheduleItem()!).getByRole("definition").textContent;

// AC34：残り日程の難しさ
describe("AC34 残り日程の難しさ", () => {
  it("前提：第 1 節の結果で c01〜c10 が 1〜10 位に並ぶ", () => {
    expect(computeStandings(ranked([]), 1).map((r) => r.clubId)).toEqual(ids);
  });

  it("残り 3 試合の相手が 2・5・9 位（1 試合は延期）なら「残り 3 試合の相手の平均順位 5.3 位」", () => {
    const data = ranked([
      match(2, "c10", "c02"),
      match(3, "c05", "c10", undefined, "postponed"),
      match(4, "c10", "c09"),
    ]);
    render(<ClubDetail data={data} club={club("c10")} />);
    expect(scheduleText()).toMatch(/^残り 3 試合の相手の平均順位 5\.3 位（J1で \d+ 番目に楽）$/);
  });

  it("平均 6.0・5.33…・5.33…・4.0 のクラブは 1・2・2・4 番目に楽", () => {
    // c03: 相手 4 → 4.0 / c04: 相手 3・6・7 → 5.33… / c06: 相手 4・7・7 → 6.0 / c07: 相手 4・6・6 → 5.33…
    const data = ranked([
      match(2, "c03", "c04"),
      match(2, "c04", "c06"),
      match(3, "c07", "c04"),
      match(3, "c06", "c07"),
      match(4, "c07", "c06"),
    ]);
    const label = (id: string) => remainingScheduleLabel(remainingSchedule(data, id), "J1");
    expect(label("c06")).toBe("残り 3 試合の相手の平均順位 6.0 位（J1で 1 番目に楽）");
    expect(label("c04")).toBe("残り 3 試合の相手の平均順位 5.3 位（J1で 2 番目に楽）");
    expect(label("c07")).toBe("残り 3 試合の相手の平均順位 5.3 位（J1で 2 番目に楽）");
    expect(label("c03")).toBe("残り 1 試合の相手の平均順位 4.0 位（J1で 4 番目に楽）");
  });

  it("同じ相手と 2 試合残っていれば 2 回数える", () => {
    const data = ranked([match(2, "c10", "c01"), match(3, "c01", "c10"), match(4, "c10", "c04")]);
    // (1 + 1 + 4) / 3 = 2.0
    expect(remainingScheduleLabel(remainingSchedule(data, "c10"), "J1")).toMatch(/^残り 3 試合の相手の平均順位 2\.0 位/);
  });

  it("残りの試合が 0 のクラブは「残り試合はありません」", () => {
    const data = ranked([match(2, "c01", "c02")]);
    render(<ClubDetail data={data} club={club("c10")} />);
    expect(scheduleText()).toBe("残り試合はありません");
  });

  it("全クラブの試合数が 0 のシーズンでは行が出ない", () => {
    const data = season(ids, [match(1, "c01", "c02"), match(2, "c03", "c04", undefined, "postponed")]);
    expect(remainingSchedule(data, "c01")).toEqual({ kind: "hidden" });
    render(<ClubDetail data={data} club={club("c01")} />);
    expect(scheduleItem()).toBeNull();
  });
});
