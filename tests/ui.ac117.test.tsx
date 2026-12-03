import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { CategoryView } from "@/components/CategoryView";
import { CompareChart } from "@/components/CompareChart";
import type { CompareSeries } from "@/lib/compare";
import { computeProgress } from "@/lib/standings";
import { seasonFor } from "./uiFixture";

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn() }) }));

/** 折れ線グラフ（figure.chart）の中の軸の名前。Recharts は軸の名前を .recharts-yAxis の外の層に描く */
const axisTitle = (container: HTMLElement) =>
  [...container.querySelector("figure.chart")!.querySelectorAll(".axis-title")].map((el) => el.textContent);
/** 強調中の点。Recharts は点を線とは別の層に描くので、点の --club（クラブカラー）でどの線の点かを見分ける */
const dotsOf = (container: HTMLElement, color: string) =>
  [...container.querySelectorAll<SVGElement>(".club-dot")].filter((d) => d.style.getPropertyValue("--club") === color);

// AC117：縦軸の名前と強調中の点
describe("AC117 縦軸の名前と強調中の点", () => {
  it("画面 1 の縦軸に「勝ち点」「順位」「首位との差（点）」が出る", () => {
    const { container } = render(<CategoryView data={seasonFor("j1")} />);
    expect(axisTitle(container)).toContain("勝ち点");
    fireEvent.click(screen.getByRole("tab", { name: "順位推移" }));
    expect(axisTitle(container)).toContain("順位");
    fireEvent.click(screen.getByRole("tab", { name: "首位との差" }));
    expect(axisTitle(container)).toContain("首位との差（点）");
  });

  it("画面 4 の縦軸に「勝ち点」「順位」が出る", () => {
    const data = seasonFor("j1");
    const club = data.clubs[0];
    const series: CompareSeries[] = [
      {
        id: "s0",
        item: { season: data.season, category: data.category, clubId: club.clubId },
        club,
        progress: computeProgress(data),
        clubCount: data.clubs.length,
        dash: "",
      },
    ];
    const props = { series, mode: "points" as const };
    const { container, rerender } = render(<CompareChart {...props} />);
    expect(axisTitle(container)).toContain("勝ち点");
    rerender(<CompareChart {...props} mode="rank" />);
    expect(axisTitle(container)).toContain("順位");
  });

  it("a の強調を固定すると a の線の各節に半径 3px の点が出て、ほかの線には点が無い", () => {
    const data = seasonFor("j1");
    const { container } = render(<CategoryView data={data} />);
    const [a, b] = data.clubs;
    expect(container.querySelectorAll(".club-dot")).toHaveLength(0);
    fireEvent.click(container.querySelector(`.end-label-${a.clubId}`)!);
    // a は 3 節消化（uiFixture）。点の数は 3 で、ほかのクラブの色の点は無い
    const dots = dotsOf(container, a.color);
    expect(dots).toHaveLength(3);
    for (const d of dots) expect(d).toHaveAttribute("r", "3");
    expect(container.querySelectorAll(".club-dot")).toHaveLength(3);
    expect(b.color).not.toBe(a.color);
    expect(dotsOf(container, b.color)).toHaveLength(0);
  });
});
