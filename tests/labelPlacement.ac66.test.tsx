import { render } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { CategoryView } from "@/components/CategoryView";
import { labelWidth, placeLabels, type Box, type LabelPoint } from "@/lib/labelPlacement";
import type { Match } from "@/lib/types";
import { match, season } from "./helpers";

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn() }) }));

const AREA: Box = { x: 0, y: 0, width: 600, height: 400 };
const pt = (id: string, x: number, y: number, r = 6): LabelPoint => ({ id, x, y, r, width: 22, height: 11 });

const overlaps = (a: Box, b: Box) =>
  Math.min(a.x + a.width, b.x + b.width) > Math.max(a.x, b.x) &&
  Math.min(a.y + a.height, b.y + b.height) > Math.max(a.y, b.y);
const hitsCircle = (b: Box, p: LabelPoint) => {
  const nx = Math.min(Math.max(p.x, b.x), b.x + b.width);
  const ny = Math.min(Math.max(p.y, b.y), b.y + b.height);
  return (nx - p.x) ** 2 + (ny - p.y) ** 2 < p.r ** 2;
};
const inside = (b: Box, a: Box) => b.x >= a.x && b.y >= a.y && b.x + b.width <= a.x + a.width && b.y + b.height <= a.y + a.height;

// AC66：散布図の略称の重なり回避
describe("AC66 散布図の略称の重なり回避", () => {
  it("略称の幅は全角 11px・半角 6.6px で見積もる", () => {
    expect(labelWidth("鹿島")).toBe(22);
    expect(labelWidth("FC")).toBeCloseTo(13.2);
  });

  it("周りに何も無いクラブの略称は点の右（縁から 4px）に出て、線は無い", () => {
    const p = placeLabels([pt("a", 100, 100)], AREA).get("a")!;
    expect(p.leader).toBe(false);
    expect(p.box).toEqual({ x: 110, y: 94.5, width: 22, height: 11 });
  });

  it("右に置くと描画領域からはみ出すクラブの略称は点の左に出る", () => {
    const p = placeLabels([pt("a", 590, 100)], AREA).get("a")!;
    expect(p.leader).toBe(false);
    expect(p.box.x + p.box.width).toBe(590 - 6 - 4);
    expect(inside(p.box, AREA)).toBe(true);
  });

  it("同じ位置の 2 クラブは、先に決めた方が右、もう一方が左に出る", () => {
    const m = placeLabels([pt("a", 100, 100), pt("b", 100, 100)], AREA);
    expect(m.get("a")!.box.x).toBeGreaterThan(100);
    expect(m.get("b")!.box.x + m.get("b")!.box.width).toBeLessThan(100);
    expect(overlaps(m.get("a")!.box, m.get("b")!.box)).toBe(false);
  });

  it("近い 8 か所がすべてふさがると 1 段遠い場所（さらに 11px 離す）に出て、線で結ばれる", () => {
    // 近い 8 か所の箱だけにかかり、遠い箱にはかからない小さな円で囲む
    const blockers = [
      [114, 100], [86, 100], [100, 87], [100, 113],
      [110, 90], [110, 110], [90, 90], [90, 110],
    ].map(([x, y], i) => pt(`z${i}`, x, y, 2));
    const p = placeLabels([pt("a", 100, 100), ...blockers], AREA).get("a")!;
    expect(p.leader).toBe(true);
    expect(p.box).toEqual({ x: 121, y: 94.5, width: 22, height: 11 });
  });

  it("置ける場所があれば、略称はどの円とも略称同士とも重ならず、描画領域に収まる", () => {
    // 20 クラブが 2 か所に固まっている（間隔 9px）
    const points = Array.from({ length: 20 }, (_, i) =>
      pt(`c${i}`, (i < 10 ? 150 : 400) + (i % 5) * 9, 150 + Math.floor((i % 10) / 5) * 9),
    );
    const m = placeLabels(points, AREA);
    const boxes = points.map((p) => m.get(p.id)!.box);
    boxes.forEach((b, i) => {
      expect(inside(b, AREA)).toBe(true);
      for (const p of points) expect(hitsCircle(b, p)).toBe(false);
      for (const other of boxes.slice(i + 1)) expect(overlaps(b, other)).toBe(false);
    });
  });

  it("画面 1 の散布図で、同じ成績の 2 クラブの略称が点の左右に分かれ、押すと画面 3 へ", () => {
    // a・b はどちらも 2 試合 2 得点 3 失点（1.00・1.50）。e・f の 4-4 で軸の端を 4 にして、a・b を図の中ほどに置く
    const matches: Match[] = [
      match(1, "a", "c", [1, 3]),
      match(1, "b", "d", [1, 3]),
      match(1, "e", "f", [4, 4]),
      match(2, "a", "d", [1, 0]),
      match(2, "b", "c", [1, 0]),
    ];
    const { container } = render(<CategoryView data={season(["a", "b", "c", "d", "e", "f"], matches)} section="scatter" />);
    const textX = (id: string) => Number(container.querySelector(`.scatter-point-${id} text`)!.getAttribute("x"));
    const cx = (id: string) => Number(container.querySelector(`.scatter-point-${id} circle`)!.getAttribute("cx"));
    // 決める順は clubId の昇順なので a が右、b が左
    expect(textX("a")).toBeGreaterThan(cx("a"));
    expect(textX("b")).toBeLessThan(cx("b"));
    expect(container.querySelector(".scatter-point-a .scatter-leader")).toBeNull();
    expect(container.querySelector(".scatter-point-a")).toHaveAttribute("href", "/j1/clubs/a");
  });
});
