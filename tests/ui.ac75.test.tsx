import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { SeasonTrends } from "@/components/SeasonTrends";
import { attackTrail, axisStart } from "@/lib/attackTrail";
import { clubSeasonTrends } from "@/lib/seasonTrends";
import type { Category, Match, SeasonData } from "@/lib/types";
import { match, season } from "./helpers";

const at = (s: string, category: Category, clubIds: string[], matches: Match[]): SeasonData => ({
  ...season(clubIds, matches, category),
  season: s,
});

/** 2024 J2（全試合終了）：k は p と 10 試合。3-1 ×5・0-1 ×3・0-0 ×2 → 15 得点 8 失点（1.50・0.80） */
const j2of2024 = () =>
  at("2024", "j2", ["k", "p"], [
    ...Array.from({ length: 5 }, (_, i) => match(i + 1, "k", "p", [3, 1])),
    ...Array.from({ length: 3 }, (_, i) => match(i + 6, "k", "p", [0, 1])),
    ...Array.from({ length: 2 }, (_, i) => match(i + 9, "k", "p", [0, 0])),
  ]);

/**
 * 2025 J1（全試合終了）：k は o と 10 試合。1-1 ×8・1-2 ×2 → 10 得点 12 失点（1.00・1.20）。
 * o 対 q の 1 試合もある（ほかのクラブの点＝背景の点は出ないことを確かめるため）
 */
const j1of2025 = () =>
  at("2025", "j1", ["k", "o", "q", "r"], [
    ...Array.from({ length: 8 }, (_, i) => match(i + 1, "k", "o", [1, 1])),
    ...Array.from({ length: 2 }, (_, i) => match(i + 9, "o", "k", [2, 1])),
    match(1, "o", "q", [1, 0]),
  ]);

const COLOR = "#123456";

function show(seasons: SeasonData[], viewing: SeasonData) {
  const trends = clubSeasonTrends(seasons, "k");
  return render(
    <SeasonTrends
      clubId="k"
      season={viewing.season}
      trends={trends}
      trail={attackTrail(trends, viewing.season)}
      color={COLOR}
    />,
  );
}

const figure = () => screen.getByRole("figure", { name: "攻撃と守備の推移" });
const pointOf = (season: string) => figure().querySelector(`.attack-trail-point[data-season="${season}"]`)!;
const circleOf = (season: string) => {
  const c = pointOf(season).querySelector(".attack-trail-dot")!;
  return {
    x: Number(c.getAttribute("cx")),
    y: Number(c.getAttribute("cy")),
    r: c.getAttribute("r"),
    fill: c.getAttribute("fill"),
    strokeWidth: c.getAttribute("stroke-width"),
  };
};

// AC75：攻撃と守備の推移
describe("AC75 攻撃と守備の推移", () => {
  it("見出し・説明・読み上げ名が出て、各点の読み上げ名は「{シーズン} {カテゴリ} 平均得点 x 平均失点 y」", () => {
    show([j1of2025(), j2of2024()], j1of2025());
    expect(screen.getByRole("heading", { level: 3, name: "攻撃と守備の推移" })).toBeInTheDocument();
    expect(screen.getByText("右ほど得点が多く、上ほど失点が少ないシーズンです")).toBeInTheDocument();
    expect(within(figure()).getByRole("img", { name: "2024 J2 平均得点 1.50 平均失点 0.80" })).toBeInTheDocument();
    expect(within(figure()).getByRole("img", { name: "2025 J1 平均得点 1.00 平均失点 1.20" })).toBeInTheDocument();
  });

  it("2024 の点は 2025 の点より右・上（縦軸は失点の少ない方が上）", () => {
    show([j1of2025(), j2of2024()], j1of2025());
    const [p2024, p2025] = [circleOf("2024"), circleOf("2025")];
    expect(p2024.x).toBeGreaterThan(p2025.x);
    expect(p2024.y).toBeLessThan(p2025.y);
  });

  it("見ているシーズンの点はクラブカラーで半径 6・ラベルは太字、ほかのシーズンは半径 4", () => {
    show([j1of2025(), j2of2024()], j1of2025());
    expect(circleOf("2025")).toMatchObject({ r: "6", fill: COLOR });
    expect(circleOf("2024").r).toBe("4");
    expect(circleOf("2024").fill).not.toBe(COLOR);
    const label = (s: string) => pointOf(s).querySelector("text")!;
    expect(label("2025").textContent).toBe("2025 J1");
    expect(label("2024").textContent).toBe("2024 J2");
    expect(label("2025").getAttribute("font-weight")).toBe("700");
    expect(label("2024").getAttribute("font-weight")).not.toBe("700");
  });

  it("2024 の点から 2025 の点へ弧の線が 1 本、その真ん中に 2025 の向きを指す矢じりが 1 つ", () => {
    show([j1of2025(), j2of2024()], j1of2025());
    const arrows = figure().querySelectorAll(".attack-trail-arrow");
    const heads = figure().querySelectorAll(".attack-trail-head");
    expect(arrows).toHaveLength(1);
    expect(heads).toHaveLength(1);
    // 始点は 2024 の点の中心、終点は 2025 の点の中心の 2 次ベジェ曲線（弧）
    const [p2024, p2025] = [circleOf("2024"), circleOf("2025")];
    const nums = arrows[0].getAttribute("d")!.match(/^M([\d.-]+),([\d.-]+) Q([\d.-]+),([\d.-]+) ([\d.-]+),([\d.-]+)$/)!.slice(1).map(Number);
    const [x0, y0, cx, cy, x1, y1] = nums;
    expect(x0).toBeCloseTo(p2024.x, 1);
    expect(y0).toBeCloseTo(p2024.y, 1);
    expect(x1).toBeCloseTo(p2025.x, 1);
    expect(y1).toBeCloseTo(p2025.y, 1);
    // 制御点は中点から、進む向きの右側（画面で時計回り）へ 2 点の距離の 20%
    const len = Math.hypot(x1 - x0, y1 - y0);
    const off = [cx - (x0 + x1) / 2, cy - (y0 + y1) / 2];
    expect(Math.hypot(off[0], off[1])).toBeCloseTo(len * 0.2, 1);
    expect((x1 - x0) * off[1] - (y1 - y0) * off[0]).toBeGreaterThan(0);
    // 矢じりの先端（1 つめの頂点）は、残り 2 頂点の中点より 2025 寄り
    const [tip, b1, b2] = heads[0].getAttribute("points")!.split(" ").map((v) => v.split(",").map(Number));
    const baseMid = [(b1[0] + b2[0]) / 2, (b1[1] + b2[1]) / 2];
    const dist = (q: number[], p: { x: number; y: number }) => Math.hypot(q[0] - p.x, q[1] - p.y);
    expect(dist(tip, p2025)).toBeLessThan(dist(baseMid, p2025));
    // 長さ 9px・幅 8px
    expect(Math.hypot(tip[0] - baseMid[0], tip[1] - baseMid[1])).toBeCloseTo(9, 1);
    expect(Math.hypot(b1[0] - b2[0], b1[1] - b2[1])).toBeCloseTo(8, 1);
    // 矢じりは弧の真ん中（t = 0.5 の点）にある
    const mid = { x: 0.25 * x0 + 0.5 * cx + 0.25 * x1, y: 0.25 * y0 + 0.5 * cy + 0.25 * y1 };
    expect(dist([(tip[0] + baseMid[0]) / 2, (tip[1] + baseMid[1]) / 2], mid)).toBeLessThan(0.1);
  });

  it("ラベルには背景色の縁取りがある", () => {
    show([j1of2025(), j2of2024()], j1of2025());
    const label = pointOf("2024").querySelector("text")!;
    expect(label).toHaveAttribute("stroke", "var(--bg)");
    expect(label).toHaveAttribute("stroke-width", "3");
    expect(label).toHaveAttribute("paint-order", "stroke");
  });

  it("3 シーズンいるクラブでは、古い点ほど薄い（0.35・0.675）。見ているシーズンの点は 1", () => {
    const j2of2023 = at("2023", "j2", ["k", "p"], [match(1, "k", "p", [1, 0])]);
    show([j1of2025(), j2of2024(), j2of2023], j1of2025());
    const opacity = (s: string) => Number(pointOf(s).querySelector(".attack-trail-dot")!.getAttribute("opacity"));
    expect(opacity("2023")).toBeCloseTo(0.35);
    expect(opacity("2024")).toBeCloseTo(0.675);
    expect(opacity("2025")).toBe(1);
    // 線の不透明度は新しい方の点と同じ式の値
    const segments = [...figure().querySelectorAll(".attack-trail-segment")].map((g) => Number(g.getAttribute("opacity")));
    expect(segments[0]).toBeCloseTo(0.675);
    expect(segments[1]).toBeCloseTo(1);
  });

  it("軸の始まりと端は自クラブの点だけで決める（ほかのクラブの値は入れない）", () => {
    const trends = clubSeasonTrends([j1of2025(), j2of2024()], "k");
    const trail = attackTrail(trends, "2025")!;
    // 平均得点：1.50・1.00 → 端 1.5・始まり 1.0（q の 0 得点は入れない）。平均失点：0.80・1.20 → 始まり 0.5・端 1.5
    expect([trail.xMin, trail.xMax]).toEqual([1, 1.5]);
    expect([trail.yMin, trail.yMax]).toEqual([0.5, 1.5]);
  });

  it("軸の始まりの決め方：最小 0.70 なら 0.5、全部同じ値なら端の 0.5 下、0 未満にはしない", () => {
    expect(axisStart(0.7, 2)).toBe(0.5);
    expect(axisStart(1.0, 1.0)).toBe(0.5);
    expect(axisStart(1.0, 1.5)).toBe(1.0);
    expect(axisStart(0.2, 0.5)).toBe(0);
    expect(axisStart(0, 0.5)).toBe(0);
  });

  it("ほかのクラブの点（背景の点）は出ない。円は自クラブのシーズンの分だけ", () => {
    show([j1of2025(), j2of2024()], j1of2025());
    expect(figure().querySelector(".attack-trail-background")).toBeNull();
    expect(figure().querySelectorAll(".attack-trail-dot")).toHaveLength(2);
    expect(within(figure()).getAllByRole("img")).toHaveLength(2);
  });

  it("途中のシーズンの点は中を塗らない丸", () => {
    const now = at("2026-2027", "j1", ["k", "o"], [match(1, "k", "o", [2, 0]), match(2, "o", "k")]);
    show([now, j2of2024()], now);
    expect(circleOf("2026-2027")).toMatchObject({ fill: "var(--bg)", strokeWidth: "2" });
    expect(circleOf("2024").strokeWidth).toBe("0");
  });

  it("自クラブの点が 1 つ以下ならグラフは出ない", () => {
    const only = j1of2025();
    expect(attackTrail(clubSeasonTrends([only], "k"), only.season)).toBeNull();
    show([only], only);
    expect(screen.queryByRole("figure", { name: "攻撃と守備の推移" })).toBeNull();
    expect(screen.queryByText("攻撃と守備の推移")).toBeNull();
  });
});

// AC75（ツールチップ）：点にホバー・フォーカス・タップすると、そのシーズンのデータを出す
describe("AC75 攻撃と守備の推移のツールチップ", () => {
  const tooltip = () => figure().querySelector(".attack-trail-tooltip");
  const rowsOf = () => [...tooltip()!.querySelectorAll("p")].map((p) => p.textContent);
  const p2024 = () => within(figure()).getByRole("img", { name: "2024 J2 平均得点 1.50 平均失点 0.80" });

  it("ホバーで「2024 J2」「1位」「10試合 5勝2分3敗 勝ち点 17」「1試合平均得点 1.50」「1試合平均失点 0.80」が出て、外れると消える", () => {
    show([j1of2025(), j2of2024()], j1of2025());
    expect(tooltip()).toBeNull();
    fireEvent.pointerEnter(p2024(), { pointerType: "mouse" });
    expect(rowsOf()).toEqual(["2024 J2", "1位", "10試合 5勝2分3敗 勝ち点 17", "1試合平均得点 1.50", "1試合平均失点 0.80"]);
    // 読み上げでは点の読み上げ名と重複するので読ませない
    expect(tooltip()).toHaveAttribute("aria-hidden", "true");
    fireEvent.pointerLeave(p2024(), { pointerType: "mouse" });
    expect(tooltip()).toBeNull();
  });

  it("途中のシーズンは「{順位}位（第{L}節時点）」", () => {
    const now = at("2026-2027", "j1", ["k", "o"], [match(1, "k", "o", [2, 0]), match(2, "o", "k")]);
    show([now, j2of2024()], now);
    fireEvent.pointerEnter(within(figure()).getByRole("img", { name: /^2026–27 J1/ }), { pointerType: "mouse" });
    expect(rowsOf().slice(0, 3)).toEqual(["2026–27 J1", "1位（第1節時点）", "1試合 1勝0分0敗 勝ち点 3"]);
  });

  it("フォーカスでも出て（Tab で移れる）、Esc で消える", () => {
    show([j1of2025(), j2of2024()], j1of2025());
    expect(p2024()).toHaveAttribute("tabindex", "0");
    fireEvent.focus(p2024());
    expect(rowsOf()[0]).toBe("2024 J2");
    fireEvent.keyDown(p2024(), { key: "Escape" });
    expect(tooltip()).toBeNull();
  });

  it("タップで出したものは、もう一度タップ・ほかの場所のタップ・Esc で消える", () => {
    show([j1of2025(), j2of2024()], j1of2025());
    fireEvent.click(p2024());
    expect(rowsOf()[0]).toBe("2024 J2");
    fireEvent.click(p2024());
    expect(tooltip()).toBeNull();
    fireEvent.click(p2024());
    fireEvent.pointerDown(document.body);
    expect(tooltip()).toBeNull();
    fireEvent.click(p2024());
    fireEvent.keyDown(document.body, { key: "Escape" });
    expect(tooltip()).toBeNull();
  });

  it("点の縦の中心にそろえ、左半分の点は右に・右半分の点は左に、点の縁から 8px 離して出す", () => {
    // 横軸は 0〜1.5。2023（平均得点 0.00）は左半分、2024（1.50）は右半分
    const j2of2023 = at("2023", "j2", ["k", "p"], [match(1, "k", "p", [0, 0])]);
    show([j1of2025(), j2of2024(), j2of2023], j1of2025());
    for (const [name, season, side] of [
      ["2024 J2 平均得点 1.50 平均失点 0.80", "2024", "left"],
      ["2023 J2 平均得点 0.00 平均失点 0.00", "2023", "right"],
    ] as const) {
      const el = within(figure()).getByRole("img", { name });
      fireEvent.pointerEnter(el, { pointerType: "mouse" });
      const c = circleOf(season);
      const t = tooltip() as HTMLElement;
      const offset = Number(c.r) + 8;
      expect(t.style.top).toBe(`${c.y}px`);
      expect(t.style.left).toBe(`${side === "right" ? c.x + offset : c.x - offset}px`);
      expect(t).toHaveClass(`scatter-tooltip-${side}`);
      fireEvent.pointerLeave(el, { pointerType: "mouse" });
    }
  });
});

// AC75（当たり判定）：近い点どうしでも、見えている点の上ではその点が反応する
describe("AC75 攻撃と守備の推移の当たり判定", () => {
  it("当たり判定（半径 12）は全部の点の本体より前（下の層）にまとめてあり、当たり判定へのホバーでもその点のツールチップが出る", () => {
    show([j1of2025(), j2of2024()], j1of2025());
    const hits = [...figure().querySelectorAll(".attack-trail-hit")];
    expect(hits.map((h) => h.getAttribute("r"))).toEqual(["12", "12"]);
    const firstPoint = figure().querySelector(".attack-trail-point")!;
    for (const h of hits) {
      expect(h.compareDocumentPosition(firstPoint) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
      expect(h.closest(".attack-trail-point")).toBeNull();
    }
    const hit2024 = figure().querySelector('.attack-trail-hit[data-season="2024"]')!;
    fireEvent.pointerEnter(hit2024, { pointerType: "mouse" });
    expect(figure().querySelector(".attack-trail-tooltip p")!.textContent).toBe("2024 J2");
    fireEvent.pointerLeave(hit2024, { pointerType: "mouse" });
    // 当たり判定のタップで固定したものは、同じ当たり判定を押しても外側扱いで閉じない
    fireEvent.pointerDown(hit2024);
    fireEvent.click(hit2024);
    expect(figure().querySelector(".attack-trail-tooltip p")!.textContent).toBe("2024 J2");
  });

  it("フォーカスの輪は点の縁から 3px 外。タッチのホバーではツールチップを出さない（タップで出す）", () => {
    show([j1of2025(), j2of2024()], j1of2025());
    const ring = pointOf("2024").querySelector(".attack-trail-ring")!;
    expect(ring.getAttribute("r")).toBe("7");
    fireEvent.pointerEnter(pointOf("2024"), { pointerType: "touch" });
    expect(figure().querySelector(".attack-trail-tooltip")).toBeNull();
  });
});
