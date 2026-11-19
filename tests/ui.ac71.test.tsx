import { render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ClubDetail } from "@/components/ClubDetail";
import { clubFormSeries, formTooltip } from "@/lib/form";
import { match, season } from "./helpers";

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn() }) }));

/** x の第 1〜6 節（キックオフ順）：勝・勝・負・分・勝・勝 */
const data = () =>
  season(
    ["x", "p"],
    [
      match(1, "x", "p", [1, 0]),
      match(2, "p", "x", [0, 2]),
      match(3, "x", "p", [0, 1]),
      match(4, "p", "x", [1, 1]),
      match(5, "x", "p", [3, 0]),
      match(6, "p", "x", [0, 1]),
      match(7, "x", "p"),
    ],
  );

// AC71：調子の推移
describe("AC71 調子の推移", () => {
  it("各節の値は、その節終了時点の直近 5 試合（あるだけ）の 1 試合平均勝ち点", () => {
    const series = clubFormSeries(data(), "x");
    expect(series.map((p) => p.round)).toEqual([1, 2, 3, 4, 5, 6]);
    // 第1節 3/1・第2節 6/2・第3節 勝勝負 6/3・第4節 勝勝負分 7/4・第5節 勝勝負分勝 10/5・第6節 勝負分勝勝 10/5
    expect(series.map((p) => p.value)).toEqual([3, 3, 2, 1.75, 2, 2]);
    expect(series[5]).toMatchObject({ matches: 5, won: 3, drawn: 1, lost: 1 });
  });

  it("ツールチップの文は「第6節終了時点 直近5試合 3勝1分1敗 1試合平均 2.00点」の形", () => {
    const series = clubFormSeries(data(), "x");
    expect(formTooltip(series[5])).toBe("第6節終了時点 直近5試合 3勝1分1敗 1試合平均 2.00点");
    expect(formTooltip(series[2])).toBe("第3節終了時点 直近3試合 2勝0分1敗 1試合平均 2.00点");
  });

  it("その節までに試合が無いクラブの節は点を打たない（null）", () => {
    // y は第 1 節は試合なし、第 2 節から
    const d = season(["x", "p", "y"], [match(1, "x", "p", [1, 0]), match(2, "y", "x", [2, 0])]);
    expect(clubFormSeries(d, "y").map((p) => p.value)).toEqual([null, 3]);
  });

  it("画面 3 に見出し「調子の推移」と読み上げ名「調子の推移」のグラフが、注記つきで出る", () => {
    const d = data();
    render(<ClubDetail data={d} club={d.clubs[0]} />);
    const heading = screen.getByRole("heading", { level: 2, name: "調子の推移" });
    const box = heading.parentElement!;
    expect(within(box).getByRole("figure", { name: "調子の推移" })).toBeInTheDocument();
    expect(box.textContent).toContain("各節の終了時点の、直近5試合の1試合平均勝ち点");
  });

  it("終わった試合が無いシーズンではグラフが出ず「まだ試合結果がありません」", () => {
    const d = season(["x", "p"], [match(1, "x", "p")]);
    render(<ClubDetail data={d} club={d.clubs[0]} />);
    expect(screen.queryByRole("figure", { name: "調子の推移" })).toBeNull();
    expect(screen.getByText("まだ試合結果がありません")).toBeInTheDocument();
  });
});
