import { render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { CategoryView } from "@/components/CategoryView";
import { attackDefense } from "@/lib/attackDefense";
import type { Match } from "@/lib/types";
import { match, season } from "./helpers";

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn() }) }));

/**
 * a は 10 試合で 15 得点・8 失点（b・c と 5 試合ずつ）。d は試合なし。
 *   a-b：3-1 ×3、2-2 ×2 → a 13 得点 7 失点
 *   a-c：1-1、1-0、0-0、0-0、0-0 → a 2 得点 1 失点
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

const region = () => screen.getByRole("region", { name: "攻撃と守備" });
const pointOf = (container: HTMLElement, id: string) =>
  container.querySelector(`.scatter-point-${id}`) as SVGAElement | null;
const circleOf = (container: HTMLElement, id: string) => {
  const circle = pointOf(container, id)!.querySelector("circle")!;
  return { x: Number(circle.getAttribute("cx")), y: Number(circle.getAttribute("cy")), r: circle.getAttribute("r") };
};

// AC40：攻撃と守備の散布図
describe("AC40 攻撃と守備の散布図", () => {
  it("10 試合で 15 得点・8 失点のクラブは横 1.50・縦 0.80、リーグ平均は得点の合計 ÷ 試合数の合計", () => {
    const chart = attackDefense(data())!;
    const a = chart.points.find((p) => p.club.clubId === "a")!;
    expect([a.scored, a.conceded]).toEqual([1.5, 0.8]);
    // 総得点 23 ÷ 延べ試合数 20
    expect(chart.average).toBeCloseTo(23 / 20);
    // 試合数 0 の d は点を出さない
    expect(chart.points.map((p) => p.club.clubId).sort()).toEqual(["a", "b", "c"]);
  });

  it("画面 1 の下に出て、点の読み上げ名は「{クラブ名} 平均得点 1.50 平均失点 0.80」、押すと画面 3 へ", () => {
    const { container } = render(<CategoryView data={data()} section="scatter" />);
    expect(within(region()).getByText(/^右ほど得点が多く、上ほど失点が少ないクラブです/)).toBeInTheDocument();
    const a = within(region()).getByRole("link", { name: "a FC 平均得点 1.50 平均失点 0.80" });
    expect(a).toHaveAttribute("href", "/j1/clubs/a");
    expect(pointOf(container, "d")).toBeNull();
  });

  it("縦軸は失点の少ない方が上、横軸は得点の多い方が右", () => {
    const { container } = render(<CategoryView data={data()} section="scatter" />);
    // b：5 試合 7 得点 13 失点（1.40・2.60）。c：5 試合 1 得点 2 失点（0.20・0.40）
    const [a, b, c] = ["a", "b", "c"].map((id) => circleOf(container, id));
    expect(c.y).toBeLessThan(a.y);
    expect(a.y).toBeLessThan(b.y);
    expect(a.x).toBeGreaterThan(b.x);
    expect(b.x).toBeGreaterThan(c.x);
  });

  it("平均線と「平均 {値}」、4 つの区画の名前が出る", () => {
    const { container } = render(<CategoryView data={data()} section="scatter" />);
    expect(container.querySelectorAll(".average-line")).toHaveLength(2);
    expect(within(region()).getAllByText("平均 1.15")).toHaveLength(2);
    for (const name of ["攻守とも上位", "守備型", "攻撃型", "攻守とも下位"]) {
      expect(within(region()).getByText(name)).toBeInTheDocument();
    }
  });

  it("クラブ選択でクラブを外しても点は消えない", () => {
    // クラブ選択は推移グラフのページのもの。全部外した URL（clubs が空）で開いても、散布図の点は全クラブ分出る
    window.history.replaceState(null, "", "/j1/attack-defense?clubs=");
    const { container } = render(<CategoryView data={data()} section="scatter" />);
    expect(pointOf(container, "a")).not.toBeNull();
    expect(pointOf(container, "b")).not.toBeNull();
  });

  it("お気に入りのクラブの点は半径 8px（ほかは 6px）", () => {
    window.localStorage.setItem("jrank:favorites", JSON.stringify(["b"]));
    const { container } = render(<CategoryView data={data()} section="scatter" />);
    expect(circleOf(container, "b").r).toBe("8");
    expect(circleOf(container, "a").r).toBe("6");
    window.localStorage.clear();
  });

  it("消化済みの試合が無いシーズンでは欄が出ない", () => {
    render(<CategoryView data={season(["a", "b"], [match(1, "a", "b")])} section="scatter" />);
    expect(screen.queryByRole("region", { name: "攻撃と守備" })).toBeNull();
  });
});
