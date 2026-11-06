import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { CategoryView } from "@/components/CategoryView";
import { layoutEndLabels, pointTicks, roundTicks } from "@/lib/chart";
import { seasonFor } from "./uiFixture";

/** 推移グラフ（figure.chart）の目盛りだけ。画面 1 には散布図の軸もある */
const xTicks = (container: HTMLElement) =>
  [...container.querySelectorAll("figure.chart .recharts-xAxis-tick-labels .recharts-cartesian-axis-tick-value")].map(
    (el) => el.textContent,
  );
const yTicks = (container: HTMLElement) =>
  [...container.querySelectorAll("figure.chart .recharts-yAxis-tick-labels .recharts-cartesian-axis-tick-value")].map(
    (el) => el.textContent,
  );
const endLabels = (container: HTMLElement) =>
  [...container.querySelectorAll<SVGTextElement>(".end-label")].map((el) => ({
    text: el.textContent,
    y: Number(el.getAttribute("y")),
  }));
/** 線の濃さ（clubId → stroke-opacity） */
const lineOpacity = (container: HTMLElement, clubId: string) =>
  container.querySelector(`.club-line-${clubId} path, path.club-line-${clubId}`)?.getAttribute("stroke-opacity");

/** 第 2 節までのデータ。第 2 節終了時点で CC と DD が勝ち点 1 で並ぶ */
const tiedAtEnd = () => {
  const data = seasonFor("j1");
  return { ...data, matches: data.matches.filter((m) => m.round <= 2) };
};

// AC9：横軸の右端＝消化済みの最大節、勝ち点の目盛りは 5 刻み、右端ラベル（同点は 12px 以上ずらす）、
//      線・右端ラベルを押すと強調を固定し、もう一度押すと解除
describe("AC9 グラフの見やすさ", () => {
  const data = seasonFor("j1");

  it("横軸の右端は最終節（6）ではなく消化済みの最大節（3）", () => {
    const { container } = render(<CategoryView data={data} />);
    const ticks = xTicks(container);
    expect(ticks[0]).toBe("1");
    expect(ticks.at(-1)).toBe("3");
    expect(ticks).not.toContain(String(data.totalRounds));
  });

  it("勝ち点の目盛りは 0 から 5 刻み（最大 7 点 → 0・5・10）", () => {
    const { container } = render(<CategoryView data={data} />);
    expect(yTicks(container)).toEqual(["0", "5", "10"]);
  });

  it("表示中の各クラブの線の右端に略称ラベルが出て、非表示のクラブには出ない", () => {
    const { container } = render(<CategoryView data={data} />);
    expect(endLabels(container).map((l) => l.text).sort()).toEqual(["J1AA", "J1BB", "J1CC", "J1DD"]);
    fireEvent.click(screen.getByRole("checkbox", { name: "J1BB クラブを表示" }));
    expect(endLabels(container).map((l) => l.text).sort()).toEqual(["J1AA", "J1CC", "J1DD"]);
  });

  it("勝ち点が同じクラブ（第 2 節の CC・DD）のラベルは 12px 以上ずれる", () => {
    const { container } = render(<CategoryView data={tiedAtEnd()} />);
    const labels = endLabels(container);
    const cc = labels.find((l) => l.text === "J1CC")!;
    const dd = labels.find((l) => l.text === "J1DD")!;
    expect(Math.abs(cc.y - dd.y)).toBeGreaterThanOrEqual(12);
  });

  it("右端ラベルを押すと強調が固定されてほかの線が薄くなり、もう一度押すと解除される", () => {
    const { container } = render(<CategoryView data={data} />);
    const label = container.querySelector(".end-label-j1bb")!;

    fireEvent.click(label);
    expect(lineOpacity(container, "j1bb")).toBe("1");
    expect(lineOpacity(container, "j1aa")).toBe("0.15");

    fireEvent.click(container.querySelector(".end-label-j1bb")!);
    expect(lineOpacity(container, "j1aa")).toBe("1");
  });

  it("右端ラベルはキーボード（Enter）でも固定・解除できる", () => {
    const { container } = render(<CategoryView data={data} />);
    const label = screen.getByRole("button", { name: "J1CC クラブの強調を固定" });
    fireEvent.keyDown(label, { key: "Enter" });
    expect(lineOpacity(container, "j1aa")).toBe("0.15");
    fireEvent.keyDown(screen.getByRole("button", { name: "J1CC クラブの強調を固定" }), { key: "Enter" });
    expect(lineOpacity(container, "j1aa")).toBe("1");
  });

  it("固定中のクラブを非表示にすると固定が解除される", () => {
    const { container } = render(<CategoryView data={data} />);
    fireEvent.click(container.querySelector(".end-label-j1bb")!);
    fireEvent.click(screen.getByRole("checkbox", { name: "J1BB クラブを表示" }));
    expect(lineOpacity(container, "j1aa")).toBe("1");
    // 表示し直しても固定は戻らない
    fireEvent.click(screen.getByRole("checkbox", { name: "J1BB クラブを表示" }));
    expect(lineOpacity(container, "j1aa")).toBe("1");
  });

  it("グラフの種類のタブは左右の矢印キーで切り替わる", () => {
    render(<CategoryView data={data} />);
    const points = screen.getByRole("tab", { name: "勝ち点推移" });
    fireEvent.keyDown(points, { key: "ArrowRight" });
    expect(screen.getByRole("tab", { name: "順位推移" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("tabpanel", { name: "順位推移" })).toBeInTheDocument();
    fireEvent.keyDown(screen.getByRole("tab", { name: "順位推移" }), { key: "ArrowLeft" });
    expect(points).toHaveAttribute("aria-selected", "true");
  });
});

describe("AC9 目盛り・ラベル配置の計算", () => {
  it("横軸の目盛り：1・5 の倍数・右端", () => {
    expect(roundTicks(2)).toEqual([1, 2]);
    expect(roundTicks(11)).toEqual([1, 5, 10, 11]);
    expect(roundTicks(10)).toEqual([1, 5, 10]);
  });

  it("勝ち点の目盛り：50 以下は 5 刻み、50 超は 10 刻み。上端は最大以上で最小の目盛り", () => {
    expect(pointTicks(0)).toEqual([0, 5]);
    expect(pointTicks(26)).toEqual([0, 5, 10, 15, 20, 25, 30]);
    expect(pointTicks(50)).toEqual([0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50]);
    expect(pointTicks(51)).toEqual([0, 10, 20, 30, 40, 50, 60]);
  });

  it("近いラベルは最小間隔まで下へ押し出し、離れたラベルは動かさない", () => {
    const offsets = layoutEndLabels(
      [
        { id: "a", y: 100 },
        { id: "b", y: 100 },
        { id: "c", y: 105 },
        { id: "d", y: 200 },
      ],
      12,
    );
    expect(offsets.get("a")).toBe(0);
    expect(offsets.get("b")).toBe(12);
    expect(offsets.get("c")).toBe(19); // 124 − 105
    expect(offsets.get("d")).toBe(0);
  });

  it("下端（maxY）を超える分は下から詰め直し、間隔は保つ", () => {
    const offsets = layoutEndLabels(
      [
        { id: "a", y: 300 },
        { id: "b", y: 300 },
        { id: "c", y: 300 },
      ],
      12,
      310,
    );
    // 300・312・324 → 下端 310 に収めて 286・298・310
    expect([offsets.get("a"), offsets.get("b"), offsets.get("c")]).toEqual([-14, -2, 10]);
  });
});
