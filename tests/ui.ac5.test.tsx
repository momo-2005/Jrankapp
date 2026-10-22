import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { CategoryView } from "@/components/CategoryView";
import { seasonFor } from "./uiFixture";

const linesIn = (container: HTMLElement) =>
  [...container.querySelectorAll(".club-line")]
    .map((el) => [...el.classList].find((c) => c.startsWith("club-line-"))!.replace("club-line-", ""))
    .sort();

// AC5：1 クラブのチェックを外すと、その線が勝ち点グラフと順位グラフの両方から消え、ほかの線は残る
describe("AC5 クラブの絞り込み", () => {
  const data = seasonFor("j1");

  it("初期状態は全クラブの線が出る", () => {
    const { container } = render(<CategoryView data={data} />);
    expect(linesIn(container)).toEqual(["j1aa", "j1bb", "j1cc", "j1dd"]);
  });

  it("チェックを外したクラブの線が、勝ち点グラフと順位グラフの両方から消える", () => {
    const { container } = render(<CategoryView data={data} />);
    fireEvent.click(screen.getByRole("checkbox", { name: "J1BB クラブを表示" }));

    // 勝ち点推移（初期表示）
    expect(screen.getByRole("tab", { name: "勝ち点推移" })).toHaveAttribute("aria-selected", "true");
    expect(linesIn(container)).toEqual(["j1aa", "j1cc", "j1dd"]);

    // 順位推移に切り替えても同じ選択のまま
    fireEvent.click(screen.getByRole("tab", { name: "順位推移" }));
    expect(screen.getByRole("figure", { name: "順位推移" })).toBeInTheDocument();
    expect(linesIn(container)).toEqual(["j1aa", "j1cc", "j1dd"]);
  });

  it("チェックを付け直すと線が戻る", () => {
    const { container } = render(<CategoryView data={data} />);
    const checkbox = screen.getByRole("checkbox", { name: "J1CC クラブを表示" });
    fireEvent.click(checkbox);
    expect(linesIn(container)).not.toContain("j1cc");
    fireEvent.click(checkbox);
    expect(linesIn(container)).toContain("j1cc");
  });

  it("横軸は 1〜最終節（spec 4 章）。消化済みが 3 節でも目盛りは最終節 6 まで出る", () => {
    const { container } = render(<CategoryView data={data} />);
    const ticks = [...container.querySelectorAll(".recharts-xAxis-tick-labels .recharts-cartesian-axis-tick-value")].map(
      (el) => el.textContent,
    );
    expect(ticks[0]).toBe("1");
    expect(ticks.at(-1)).toBe(String(data.totalRounds));
  });

  it("全解除で線が無くなり、全選択で全部戻る", () => {
    const { container } = render(<CategoryView data={data} />);
    fireEvent.click(screen.getByRole("button", { name: "全解除" }));
    expect(linesIn(container)).toEqual([]);
    fireEvent.click(screen.getByRole("button", { name: "全選択" }));
    expect(linesIn(container)).toEqual(["j1aa", "j1bb", "j1cc", "j1dd"]);
  });
});
