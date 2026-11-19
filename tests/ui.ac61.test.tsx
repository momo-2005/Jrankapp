import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { SeasonTrends } from "@/components/SeasonTrends";
import { attackTrail } from "@/lib/attackTrail";
import { categoryRankSeries } from "@/lib/categoryHistory";
import type { SeasonTrend } from "@/lib/seasonTrends";
import type { Category } from "@/lib/types";

const trend = (season: string, category: Category, rank: number | null, opts: Partial<SeasonTrend> = {}): SeasonTrend => ({
  season,
  category,
  played: rank === null ? 0 : 30,
  scored: 1.2,
  conceded: 1.1,
  won: 0,
  drawn: 0,
  lost: 0,
  goalDiff: 0,
  points: 0,
  rank,
  round: 38,
  settled: true,
  ...opts,
});

const trends = [
  trend("2021", "j3", 2),
  trend("2023", "j3", 1),
  trend("2024", "j2", 3),
  trend("2025", "j1", 10),
  trend("2026-2027", "j1", 5, { settled: false, round: 14 }),
];

function show(ts: SeasonTrend[] = trends) {
  return render(<SeasonTrends clubId="x" season="2026-2027" trends={ts} categoryRanks={categoryRankSeries(ts)} />);
}

describe("AC61 所属カテゴリと順位の推移（表示）", () => {
  it("過去の順位表の、表の下に見出しとグラフが出る（攻撃と守備の推移より前）", () => {
    render(
      <SeasonTrends
        clubId="x"
        season="2026-2027"
        trends={trends}
        categoryRanks={categoryRankSeries(trends)}
        trail={attackTrail(trends, "2026-2027")}
      />,
    );
    const region = screen.getByRole("region", { name: "過去の順位表" });
    const heading = within(region).getByRole("heading", { level: 3, name: "所属カテゴリと順位" });
    const chart = within(region).getByRole("figure", { name: "所属カテゴリと順位の推移" });
    const trendsChart = within(region).getByRole("figure", { name: "攻撃と守備の推移" });
    expect(heading.nextElementSibling).toBe(chart);
    // 表がグラフより前（AC61 の改訂：表の下）
    const table = within(region).getByRole("table");
    expect(table.compareDocumentPosition(chart) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    // DOM の順で、所属カテゴリと順位のグラフが攻撃と守備の推移より前
    expect(chart.compareDocumentPosition(trendsChart) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("帯のラベル J1・J2・J3 と、横軸に全シーズンの表記が出る", () => {
    show();
    const chart = screen.getByRole("figure", { name: "所属カテゴリと順位の推移" });
    const texts = [...chart.querySelectorAll("text")].map((t) => t.textContent);
    expect(texts).toEqual(expect.arrayContaining(["J1", "J2", "J3", "2020", "2021", "2022", "2023", "2024", "2025", "2026–27"]));
  });

  it("各点の読み上げ名が AC60 の文で、途中のシーズンの点は中を塗らない丸。線は 3 本", () => {
    show();
    const chart = screen.getByRole("figure", { name: "所属カテゴリと順位の推移" });
    const points = within(chart).getAllByRole("img");
    expect(points.map((p) => p.getAttribute("aria-label"))).toEqual([
      "2021 J3 2位",
      "2023 J3 1位",
      "2024 J2 3位",
      "2025 J1 10位",
      "2026–27 J1 5位（第14節時点）",
    ]);
    expect(points.map((p) => p.classList.contains("cr-point-partial"))).toEqual([false, false, false, false, true]);
    expect(chart.querySelectorAll(".cr-line")).toHaveLength(3);
  });

  it("点にフォーカス・ホバーで吹き出しが出て、Esc で閉じる", () => {
    show();
    const chart = screen.getByRole("figure", { name: "所属カテゴリと順位の推移" });
    const point = within(chart).getByRole("img", { name: "2024 J2 3位" });
    fireEvent.focus(point);
    expect(chart.querySelector(".cr-tooltip")!.textContent).toBe("2024 J2 3位");
    fireEvent.keyDown(point, { key: "Escape" });
    expect(chart.querySelector(".cr-tooltip")).toBeNull();
    fireEvent.pointerEnter(within(chart).getByRole("img", { name: "2025 J1 10位" }), { pointerType: "mouse" });
    expect(chart.querySelector(".cr-tooltip")!.textContent).toBe("2025 J1 10位");
  });

  it("マウスでホバー中にクリックしても吹き出しは消えない（レビュー指摘の再発防止）", () => {
    show();
    const chart = screen.getByRole("figure", { name: "所属カテゴリと順位の推移" });
    const point = within(chart).getByRole("img", { name: "2025 J1 10位" });
    fireEvent.pointerEnter(point, { pointerType: "mouse" });
    fireEvent.mouseDown(point);
    fireEvent.click(point);
    expect(chart.querySelector(".cr-tooltip")!.textContent).toBe("2025 J1 10位");
    fireEvent.pointerLeave(point, { pointerType: "mouse" });
    // クリックで固定したので、離れても出たまま。ほかの場所を押すと閉じる
    expect(chart.querySelector(".cr-tooltip")).not.toBeNull();
    fireEvent.pointerDown(document.body);
    expect(chart.querySelector(".cr-tooltip")).toBeNull();
  });

  it("クリックで固定した吹き出しは、フォーカスが無くても Esc で閉じる。キーボードで別の点へ移ると切り替わる", () => {
    show();
    const chart = screen.getByRole("figure", { name: "所属カテゴリと順位の推移" });
    fireEvent.click(within(chart).getByRole("img", { name: "2021 J3 2位" }));
    fireEvent.keyDown(document.body, { key: "Escape" });
    expect(chart.querySelector(".cr-tooltip")).toBeNull();
    fireEvent.click(within(chart).getByRole("img", { name: "2021 J3 2位" }));
    fireEvent.focus(within(chart).getByRole("img", { name: "2024 J2 3位" }));
    expect(chart.querySelector(".cr-tooltip")!.textContent).toBe("2024 J2 3位");
  });

  it("タップ（クリック）で吹き出しが出て、もう一度で閉じる", () => {
    show();
    const chart = screen.getByRole("figure", { name: "所属カテゴリと順位の推移" });
    const point = within(chart).getByRole("img", { name: "2021 J3 2位" });
    fireEvent.click(point);
    expect(chart.querySelector(".cr-tooltip")!.textContent).toBe("2021 J3 2位");
    fireEvent.click(point);
    expect(chart.querySelector(".cr-tooltip")).toBeNull();
    // タッチのポインターではホバー扱いにしない
    fireEvent.pointerEnter(point, { pointerType: "touch" });
    expect(chart.querySelector(".cr-tooltip")).toBeNull();
  });

  it("点が 1 つも無いクラブではグラフが出ない", () => {
    show([trend("2026-2027", "j1", null)]);
    expect(screen.queryByRole("figure", { name: "所属カテゴリと順位の推移" })).toBeNull();
    expect(screen.queryByRole("heading", { name: "所属カテゴリと順位" })).toBeNull();
  });
});
