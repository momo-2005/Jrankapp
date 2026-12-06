import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { CategoryView } from "@/components/CategoryView";
import type { Match } from "@/lib/types";
import { match, season } from "./helpers";

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn() }) }));

/** AC40 と同じデータ。a（1.50・0.80）は右上、c（0.20・0.40）は左上、b（1.40・2.60）は下 */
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

const figure = (container: HTMLElement) => container.querySelector(".attack-defense-chart")!;
const pointOf = (container: HTMLElement, id: string) => container.querySelector(`.scatter-point-${id}`)!;
const points = (container: HTMLElement) => container.querySelector(".scatter-points")!;

// AC95：散布図の見た目（モダン・ミニマル）
describe("AC95 散布図の見た目（モダン・ミニマル）", () => {
  it("軸の線と目盛りの線が無く、目盛りの位置に --grid の格子がある", () => {
    const { container } = render(<CategoryView data={data()} section="scatter" />);
    const fig = figure(container);
    expect(fig.querySelector(".recharts-cartesian-axis-line")).toBeNull();
    expect(fig.querySelector(".recharts-cartesian-axis-tick-line")).toBeNull();
    // Recharts 3 は CartesianGrid の className を各線（line）に付ける
    const lines = fig.querySelectorAll("line.scatter-grid");
    expect(lines.length).toBeGreaterThan(0);
    for (const line of lines) expect(line.getAttribute("stroke")).toBe("var(--grid)");
  });

  it("軸の名前は「1試合平均得点 →」「1試合平均失点（少ない ↑）」", () => {
    render(<CategoryView data={data()} section="scatter" />);
    const region = screen.getByRole("region", { name: "攻撃と守備" });
    expect(within(region).getByText("1試合平均得点 →")).toBeInTheDocument();
    expect(within(region).getByText("1試合平均失点（少ない ↑）")).toBeInTheDocument();
  });

  it("右上「攻守とも上位」の区画だけが --win・不透明度 0.06 で塗られる", () => {
    const { container } = render(<CategoryView data={data()} section="scatter" />);
    const areas = [...figure(container).querySelectorAll(".quadrant path, path.quadrant")];
    expect(areas).toHaveLength(4);
    const filled = areas.filter((a) => a.getAttribute("fill") !== "none");
    expect(filled).toHaveLength(1);
    expect(filled[0].getAttribute("fill")).toBe("var(--win)");
    expect(filled[0].getAttribute("fill-opacity")).toBe("0.06");
    // 塗られた区画は右上（平均線より右・上）にある：区画の名前「攻守とも上位」と同じ区画
    const box = (el: Element) => ({ x: Number(el.getAttribute("x")), y: Number(el.getAttribute("y")) });
    const others = areas.filter((a) => a !== filled[0]).map(box);
    const top = box(filled[0]);
    expect(others.some((o) => o.x < top.x)).toBe(true);
    expect(others.some((o) => o.y > top.y)).toBe(true);
    expect(Math.max(...others.map((o) => o.x))).toBeLessThanOrEqual(top.x);
    expect(Math.min(...others.map((o) => o.y))).toBeLessThanOrEqual(top.y);
  });

  it("点にホバーすると is-hovering / is-hovered が付き、外れると外れる", () => {
    const { container } = render(<CategoryView data={data()} section="scatter" />);
    expect(points(container)).not.toHaveClass("is-hovering");
    fireEvent.mouseEnter(pointOf(container, "a"));
    expect(points(container)).toHaveClass("is-hovering");
    expect(pointOf(container, "a")).toHaveClass("is-hovered");
    expect(pointOf(container, "b")).not.toHaveClass("is-hovered");
    expect(pointOf(container, "c")).not.toHaveClass("is-hovered");
    fireEvent.mouseLeave(pointOf(container, "a"));
    expect(points(container)).not.toHaveClass("is-hovering");
    expect(pointOf(container, "a")).not.toHaveClass("is-hovered");
  });

  it("フォーカスでも同じく強調され、外れると戻る", () => {
    const { container } = render(<CategoryView data={data()} section="scatter" />);
    fireEvent.focus(pointOf(container, "c"));
    expect(points(container)).toHaveClass("is-hovering");
    expect(pointOf(container, "c")).toHaveClass("is-hovered");
    expect(pointOf(container, "a")).not.toHaveClass("is-hovered");
    fireEvent.blur(pointOf(container, "c"));
    expect(points(container)).not.toHaveClass("is-hovering");
  });
});
