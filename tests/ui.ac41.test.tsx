import { render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ClubDetail } from "@/components/ClubDetail";
import { opponentSplit } from "@/lib/opponentSplit";
import { computeStandings } from "@/lib/standings";
import type { Match } from "@/lib/types";
import { club, match, season } from "./helpers";

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn() }) }));

const pad = (n: number) => `c${String(n).padStart(2, "0")}`;
const others = Array.from({ length: 19 }, (_, i) => pad(i + 1));

/**
 * 20 クラブ（x と c01〜c19）。
 *   c01〜c09 が c11〜c19 にそれぞれ 5-0 で勝つ → 上位 10（x と c01〜c09）・下位 10（c10〜c19）に分かれる
 *   x：上位の c01・c02 に勝ち、c03 と分け、c04 に負け。下位の c11・c12・c13 に勝つ。c05 戦は未実施、c06 戦は延期
 */
function twenty() {
  const setup: Match[] = Array.from({ length: 9 }, (_, i) => match(1, pad(i + 1), pad(i + 11), [5, 0]));
  const x: Match[] = [
    match(2, "x", "c01", [1, 0]),
    match(3, "c02", "x", [0, 2]),
    match(4, "x", "c03", [1, 1]),
    match(5, "c04", "x", [1, 0]),
    match(6, "x", "c11", [1, 0]),
    match(7, "c12", "x", [0, 1]),
    match(8, "x", "c13", [2, 0]),
    match(9, "x", "c05"),
    match(10, "c06", "x", undefined, "postponed"),
  ];
  return season(["x", ...others], [...setup, ...x]);
}

/** 表の行（行見出し・試合・勝分負・1試合平均）を「 | 」でつなぐ（行の形は AC153） */
const text = (label: RegExp) => {
  const region = screen.getByRole("region", { name: "上位・下位との相性" });
  const th = within(region).getByRole("rowheader", { name: label });
  return [...th.parentElement!.children].map((cell) => cell.textContent).join(" | ");
};

// AC41：上位・下位との相性
describe("AC41 上位・下位との相性", () => {
  it("前提：上位 10 クラブは x と c01〜c09", () => {
    const data = twenty();
    const top = computeStandings(data, 10)
      .slice(0, 10)
      .map((r) => r.clubId)
      .sort();
    expect(top).toEqual(["c01", "c02", "c03", "c04", "c05", "c06", "c07", "c08", "c09", "x"]);
  });

  it("20 クラブで上位に 2勝1分1敗・下位に 3勝0分0敗なら、1試合平均 1.75点・3.00点（未実施・延期は数えない）", () => {
    render(<ClubDetail data={twenty()} club={club("x")} />);
    expect(text(/^上位（/)).toBe("上位（1〜10位） | 4 | 2勝1分1敗 | 1.75");
    expect(text(/^下位（/)).toBe("下位（11〜20位） | 3 | 3勝0分0敗 | 3.00");
  });

  it("5 クラブなら上位は 1〜3 位、下位は 4〜5 位。自クラブは数えず、試合の無い側は「試合なし」", () => {
    // a 3 勝で 1 位、b・c がそれに続き、d・e は勝ち点 0
    const data = season(["a", "b", "c", "d", "e"], [
      match(1, "a", "b", [1, 0]),
      match(2, "a", "c", [1, 0]),
      match(3, "b", "d", [2, 0]),
      match(4, "c", "e", [2, 0]),
    ]);
    const split = opponentSplit(data, "a")!;
    expect([split.upper.fromRank, split.upper.toRank, split.lower.fromRank, split.lower.toRank]).toEqual([1, 3, 4, 5]);
    // a は上位（b・c）とだけ当たっている。a 自身は上位側に数えない
    expect(split.upper.played).toBe(2);
    render(<ClubDetail data={data} club={club("a")} />);
    expect(text(/^下位（/)).toBe("下位（4〜5位） | 試合なし");
  });

  it("消化済みの試合が無いシーズンでは欄が出ない", () => {
    const data = season(["a", "b"], [match(1, "a", "b")]);
    expect(opponentSplit(data, "a")).toBeNull();
    render(<ClubDetail data={data} club={club("a")} />);
    expect(screen.queryByRole("region", { name: "上位・下位との相性" })).toBeNull();
  });
});
