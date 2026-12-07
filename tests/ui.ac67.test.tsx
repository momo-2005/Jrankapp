import { readFileSync } from "node:fs";
import path from "node:path";
import { fireEvent, render } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { CategoryView } from "@/components/CategoryView";
import type { Match } from "@/lib/types";
import { match, season } from "./helpers";

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn() }) }));

/**
 * AC40 と同じデータ。a は 10 試合で 15 得点・8 失点（1.50・0.80）、c は 0.20・0.40。
 * 横軸の端は 1.5 なので、a は描画領域の右端（右半分）、c は左半分にある
 */
function data() {
  const ab: Match[] = [
    ...Array.from({ length: 3 }, (_, i) => match(i + 1, "a", "b", [3, 1])),
    ...Array.from({ length: 2 }, (_, i) => match(i + 4, "a", "b", [2, 2])),
  ];
  const ac: Match[] = [[1, 1], [1, 0], [0, 0], [0, 0], [0, 0]].map(([h, x], i) =>
    match(i + 1, "a", "c", [h, x] as [number, number]),
  );
  return season(["a", "b", "c", "d"], [...ab, ...ac]);
}

const pointOf = (container: HTMLElement, id: string) => container.querySelector(`.scatter-point-${id}`)!;
const tooltip = (container: HTMLElement) => container.querySelector<HTMLElement>(".scatter-tooltip");
const circle = (container: HTMLElement, id: string) => {
  const c = pointOf(container, id).querySelector("circle")!;
  return { x: Number(c.getAttribute("cx")), y: Number(c.getAttribute("cy")), r: Number(c.getAttribute("r")) };
};

// AC67：散布図のツールチップ
describe("AC67 散布図のツールチップ", () => {
  it("点にホバーするとクラブ名と 1 試合平均得点・失点が出て、ホバーが外れると消える", () => {
    const { container } = render(<CategoryView data={data()} section="scatter" />);
    expect(tooltip(container)).toBeNull();
    fireEvent.mouseEnter(pointOf(container, "a"));
    const tip = tooltip(container)!;
    expect(tip).not.toBeNull();
    expect(tip.querySelector(".chart-tooltip-title")).toHaveTextContent("a FC");
    expect(tip).toHaveTextContent("1試合平均得点 1.50");
    expect(tip).toHaveTextContent("1試合平均失点 0.80");
    expect(tip).toHaveAttribute("aria-hidden", "true");
    fireEvent.mouseLeave(pointOf(container, "a"));
    expect(tooltip(container)).toBeNull();
  });

  it("キーボードでフォーカスしても出て、フォーカスが外れると消える", () => {
    const { container } = render(<CategoryView data={data()} section="scatter" />);
    fireEvent.focus(pointOf(container, "c"));
    expect(tooltip(container)).toHaveTextContent("c FC");
    expect(tooltip(container)).toHaveTextContent("1試合平均得点 0.20");
    expect(tooltip(container)).toHaveTextContent("1試合平均失点 0.40");
    fireEvent.blur(pointOf(container, "c"));
    expect(tooltip(container)).toBeNull();
  });

  it("左半分の点では点の右に、右半分の点では点の左に、縁から 8px 離して点の縦の中心に出る", () => {
    const { container } = render(<CategoryView data={data()} section="scatter" />);
    fireEvent.mouseEnter(pointOf(container, "c"));
    const c = circle(container, "c");
    let tip = tooltip(container)!;
    expect(tip).toHaveClass("scatter-tooltip-right");
    expect(parseFloat(tip.style.left)).toBeCloseTo(c.x + c.r + 8);
    expect(parseFloat(tip.style.top)).toBeCloseTo(c.y);
    fireEvent.mouseLeave(pointOf(container, "c"));

    fireEvent.mouseEnter(pointOf(container, "a"));
    const a = circle(container, "a");
    tip = tooltip(container)!;
    expect(tip).toHaveClass("scatter-tooltip-left");
    expect(parseFloat(tip.style.left)).toBeCloseTo(a.x - a.r - 8);
    expect(parseFloat(tip.style.top)).toBeCloseTo(a.y);
  });

  it("ホバー中にシーズン・カテゴリのデータが差し替わると、ホバーが外れたものとして消える", () => {
    const { container, rerender } = render(<CategoryView data={data()} section="scatter" />);
    fireEvent.mouseEnter(pointOf(container, "a"));
    expect(tooltip(container)).not.toBeNull();
    rerender(<CategoryView data={data()} section="scatter" />);
    expect(tooltip(container)).toBeNull();
  });

  it("ツールチップはマウス操作を受けず、左に出すときは自分の幅だけ左へずらす", () => {
    const css = readFileSync(path.join(process.cwd(), "app/globals.css"), "utf8");
    const base = css.match(/\.scatter-tooltip\s*\{([^}]*)\}/);
    expect(base![1]).toMatch(/pointer-events:\s*none/);
    expect(base![1]).toMatch(/transform:\s*translateY\(-50%\)/);
    const left = css.match(/\.scatter-tooltip-left\s*\{([^}]*)\}/);
    expect(left![1]).toMatch(/transform:\s*translate\(-100%,\s*-50%\)/);
  });
});
