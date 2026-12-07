import { render } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ClubDetail } from "@/components/ClubDetail";
import { ClubRoundTooltip } from "@/components/ClubRoundMarks";
import { ProgressChart, clubRoundFooter } from "@/components/ProgressChart";
import { clubMatchRows, clubRoundMatches } from "@/lib/clubDetail";
import { computeProgress } from "@/lib/standings";
import { match, season } from "./helpers";

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn() }) }));

/** x：第 1 節 勝（H 2–0）・第 2 節 負・第 3 節 未実施・第 4 節 分。q・r の試合で第 3 節も消化済みにする */
const data = () =>
  season(
    ["x", "p", "q", "r"],
    [
      match(1, "x", "p", [2, 0]),
      match(1, "q", "r", [1, 0]),
      match(2, "p", "x", [1, 0]),
      match(2, "q", "r", [0, 0]),
      match(3, "x", "p"),
      match(3, "q", "r", [2, 2]),
      match(4, "p", "x", [1, 1]),
      match(4, "r", "q", [0, 1]),
    ],
  );

const dotsIn = (figure: Element) =>
  [...figure.querySelectorAll<SVGCircleElement>("circle.result-dot")].map((c) => ({
    round: Number(c.getAttribute("data-round")),
    fill: c.getAttribute("fill"),
  }));

// AC151：クラブ詳細のグラフは 1 試合ごと
describe("AC151 クラブ詳細のグラフは 1 試合ごと", () => {
  it("3 枚とも第 1・2・4 節に結果の色の点があり、試合の無い第 3 節には点が無い", () => {
    const d = data();
    const { container } = render(<ClubDetail data={d} club={d.clubs[0]} />);
    const figures = [...container.querySelectorAll(".club-charts figure.chart")];
    expect(figures.map((f) => f.getAttribute("aria-label"))).toEqual(["勝ち点推移", "順位推移", "調子の推移"]);
    for (const figure of figures) {
      expect(dotsIn(figure)).toEqual([
        { round: 1, fill: "var(--win)" },
        { round: 2, fill: "var(--loss)" },
        { round: 4, fill: "var(--draw)" },
      ]);
    }
  });

  it("勝ち点推移の点の値は 3・3・（無し）・4（第 3 節で線が途切れる）", () => {
    const d = data();
    const { container } = render(<ClubDetail data={d} club={d.clubs[0]} />);
    const points = container.querySelector('.club-charts figure[aria-label="勝ち点推移"]')!;
    const ys = [...points.querySelectorAll<SVGCircleElement>("circle.result-dot")].map((c) => Number(c.getAttribute("cy")));
    // 第 1・2 節は同じ高さ（勝ち点 3）、第 4 節は 1 つ上（勝ち点 4）
    expect(ys[0]).toBe(ys[1]);
    expect(ys[2]).toBeLessThan(ys[1]);
    // 線は 2 つの区間に分かれる（第 1〜2 節と、第 4 節だけ）
    const path = points.querySelector(".club-line path.recharts-curve, path.recharts-line-curve")!;
    expect((path.getAttribute("d") ?? "").match(/M/g)).toHaveLength(2);
  });

  it("勝ち点推移の第 1 節のツールチップは「第1節」「H p FC 2–0 勝」「1位 勝ち点3」", () => {
    const d = data();
    const matches = clubRoundMatches(clubMatchRows(d, "x"));
    const progress = computeProgress(d);
    const { container } = render(
      <ClubRoundTooltip matches={matches} round={1} footer={clubRoundFooter(progress, "x", 1)} />,
    );
    expect(container.querySelector(".chart-tooltip-title")!.textContent).toBe("第1節");
    expect([...container.querySelectorAll("li")].map((li) => li.textContent)).toEqual(["H p FC 2–0 勝"]);
    expect(container.querySelector(".club-round-tooltip-footer")!.textContent).toBe("1位 勝ち点3");
  });

  it("試合が無い節（第 3 節）にはツールチップを出さない", () => {
    const d = data();
    const matches = clubRoundMatches(clubMatchRows(d, "x"));
    const { container } = render(<ClubRoundTooltip matches={matches} round={3} footer="—" />);
    expect(container.innerHTML).toBe("");
  });

  it("同じ節に 2 試合あれば、点の色はキックオフの遅い方", () => {
    const first = match(1, "x", "p", [0, 1]);
    const second = { ...match(1, "p", "x", [0, 3]), kickoff: "2026-09-30T10:00:00Z" };
    const d = season(["x", "p"], [second, first]);
    const { container } = render(<ClubDetail data={d} club={d.clubs[0]} />);
    const figure = container.querySelector('.club-charts figure[aria-label="勝ち点推移"]')!;
    expect(dotsIn(figure)).toEqual([{ round: 1, fill: "var(--win)" }]);
  });

  it("画面 1 の推移グラフ（clubMatches なし）は今までどおり第 3 節にも値があり、結果の点は無い", () => {
    const d = data();
    const progress = computeProgress(d);
    const { container } = render(
      <ProgressChart progress={progress} clubs={[d.clubs[0]]} mode="points" clubCount={4} />,
    );
    expect(container.querySelectorAll("circle.result-dot")).toHaveLength(0);
    const path = container.querySelector("path.recharts-curve, path.recharts-line-curve")!;
    expect((path.getAttribute("d") ?? "").match(/M/g)).toHaveLength(1);
  });
});
