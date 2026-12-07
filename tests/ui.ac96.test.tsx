import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { CategoryView } from "@/components/CategoryView";
import { previousAttackDefense } from "@/lib/attackDefense";
import { getAnySeason } from "@/lib/data";
import { previousSeasonOf } from "@/lib/seasons";
import type { Match, SeasonData } from "@/lib/types";
import { match, season } from "./helpers";

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn() }) }));

const range = (n: number) => Array.from({ length: n }, (_, i) => i + 1);

/** 2025 年の J1（今季）：a・b・x が第 14 節まで。a は毎節 b か x と 1-1 */
function current(): SeasonData {
  const matches: Match[] = range(14).map((r) => match(r, "a", r % 2 ? "b" : "x", [1, 1]));
  return { ...season(["a", "b", "x"], matches), season: "2025" };
}

/**
 * 2024 年の J1（前季）：a・b・y（x は J2 にいた）。
 * 第 1〜14 節：a-b が 2-1 ×7、1-1 ×7 → a は 14 試合 21 得点 14 失点（1.50・1.00）。
 * 第 15 節：a-b 5-0（R＝14 なので数えない）
 */
function previous(lastRound = 15): SeasonData {
  const matches: Match[] = [
    ...range(14).map((r) => match(r, "a", "b", r <= 7 ? [2, 1] : [1, 1])),
    ...range(14).map((r) => match(r, "y", "y2", [0, 0])),
    ...(lastRound >= 15 ? [match(15, "a", "b", [5, 0])] : []),
  ];
  return { ...season(["a", "b", "y", "y2"], matches), season: "2024" };
}

const pointOf = (container: HTMLElement, id: string) => container.querySelector(`.scatter-point-${id}`)!;
const toggle = () => screen.getByRole("button", { name: "前季と比べる" });
const region = () => screen.getByRole("region", { name: "攻撃と守備" });

// AC96：攻撃と守備を前季と比べる
describe("AC96 攻撃と守備を前季と比べる", () => {
  it("前季はシーズン一覧で 1 つ古いシーズン（2026-2027 → 2025、2025 → 2024、2020 → なし）", () => {
    expect(previousSeasonOf("2026-2027")).toBe("2025");
    expect(previousSeasonOf("2025")).toBe("2024");
    expect(previousSeasonOf("2020")).toBeUndefined();
  });

  it("前季の R の終了時点の、今季の点のあるクラブだけの位置になる（R＝L と前季の最大節の小さい方）", () => {
    const prev = previousAttackDefense(current(), previous())!;
    expect(prev.season).toBe("2024");
    expect(prev.round).toBe(14);
    // a は 1.50・1.00（第 15 節の 5-0 は数えない）。前季にいない x、今季にいない y は出ない
    const a = prev.points.find((p) => p.clubId === "a")!;
    expect([a.scored, a.conceded]).toEqual([1.5, 1]);
    expect(prev.points.map((p) => p.clubId).sort()).toEqual(["a", "b"]);
  });

  it("前季の最大節が L より小さいときは、前季の最大節が R になる", () => {
    const short = { ...previous(), matches: previous().matches.filter((m) => m.round <= 10) };
    expect(previousAttackDefense(current(), short)!.round).toBe(10);
  });

  it("ブラウザに渡すのは前季のシーズン・R と、点の clubId・平均得点・平均失点だけ", () => {
    const prev = previousAttackDefense(current(), previous())!;
    expect(Object.keys(prev).sort()).toEqual(["points", "round", "season"]);
    for (const p of prev.points) expect(Object.keys(p).sort()).toEqual(["clubId", "conceded", "scored"]);
  });

  it("前季なし・前季の点が 1 つも無いときは null", () => {
    expect(previousAttackDefense(current(), undefined)).toBeNull();
    const other = { ...season(["y", "y2"], [match(1, "y", "y2", [1, 0])]), season: "2024" };
    expect(previousAttackDefense(current(), other)).toBeNull();
  });

  it("2020 年の J1・2021 年の J3 は前季のデータが無く null", () => {
    for (const [s, c] of [["2020", "j1"], ["2021", "j3"]] as const) {
      const data = getAnySeason(s, c)!;
      const p = previousSeasonOf(s);
      expect(previousAttackDefense(data, p ? getAnySeason(p, c) : undefined)).toBeNull();
    }
  });

  it("ボタンを押すと前季の点・凡例が出て読み上げ名に前季が付き、もう一度押すと元に戻る", () => {
    const data = current();
    const { container } = render(<CategoryView data={data} previousScatter={previousAttackDefense(data, previous())} section="scatter" />);
    expect(toggle()).toHaveAttribute("aria-pressed", "false");
    expect(container.querySelector(".scatter-prev")).toBeNull();
    const plain = "a FC 平均得点 1.00 平均失点 1.00";
    expect(within(region()).getByRole("link", { name: plain })).toBeInTheDocument();

    fireEvent.click(toggle());
    expect(toggle()).toHaveAttribute("aria-pressed", "true");
    expect(pointOf(container, "a").querySelector(".scatter-prev")).not.toBeNull();
    expect(pointOf(container, "a").querySelector(".scatter-arrow")).not.toBeNull();
    // x は前季に J1 にいない（J2）ので前季の点も矢印も無い
    expect(pointOf(container, "x").querySelector(".scatter-prev")).toBeNull();
    expect(pointOf(container, "x").querySelector(".scatter-arrow")).toBeNull();
    expect(
      within(region()).getByRole("link", { name: `${plain} 前季 平均得点 1.50 平均失点 1.00` }),
    ).toBeInTheDocument();
    expect(within(region()).getByText("○ 前季（2024 第14節）→ ● 今季（第14節）")).toBeInTheDocument();
    // 前季の点・矢印は読ませない
    expect(pointOf(container, "a").querySelector(".scatter-previous")).toHaveAttribute("aria-hidden", "true");

    fireEvent.click(toggle());
    expect(toggle()).toHaveAttribute("aria-pressed", "false");
    expect(container.querySelector(".scatter-prev")).toBeNull();
    expect(container.querySelector(".scatter-arrow")).toBeNull();
    expect(within(region()).queryByText(/前季（2024/)).toBeNull();
    expect(within(region()).getByRole("link", { name: plain })).toBeInTheDocument();
  });

  it("前季の点は横 1.50・縦 1.00 の位置（今季 1.00・1.00 の a より右、同じ高さ）", () => {
    const data = current();
    const { container } = render(<CategoryView data={data} previousScatter={previousAttackDefense(data, previous())} section="scatter" />);
    fireEvent.click(toggle());
    const a = pointOf(container, "a");
    const now = a.querySelector("circle:not(.scatter-prev)")!;
    const prev = a.querySelector(".scatter-prev")!;
    expect(Number(prev.getAttribute("cx"))).toBeGreaterThan(Number(now.getAttribute("cx")));
    expect(Number(prev.getAttribute("cy"))).toBeCloseTo(Number(now.getAttribute("cy")));
  });

  it("カテゴリ（シーズン）が替わると、初期のオフに戻る", () => {
    const data = current();
    const prev = previousAttackDefense(data, previous());
    const { rerender } = render(<CategoryView data={data} previousScatter={prev} section="scatter" />);
    fireEvent.click(toggle());
    expect(toggle()).toHaveAttribute("aria-pressed", "true");
    const j2 = { ...data, category: "j2" as const };
    rerender(<CategoryView data={j2} previousScatter={prev} section="scatter" />);
    expect(toggle()).toHaveAttribute("aria-pressed", "false");
  });

  it("前季の点が無いとき（previousScatter が null）はボタンが出ない", () => {
    render(<CategoryView data={current()} previousScatter={null} section="scatter" />);
    expect(screen.queryByRole("button", { name: "前季と比べる" })).toBeNull();
  });
});
