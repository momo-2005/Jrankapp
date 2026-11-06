import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { CategoryView } from "@/components/CategoryView";
import { ChartTooltip } from "@/components/ProgressChart";
import { toChartRows } from "@/lib/chart";
import { computeProgress, computeStandings } from "@/lib/standings";
import { parseViewState, serializeViewState } from "@/lib/viewState";
import { seasonFor } from "./uiFixture";

const openAt = (query: string) => window.history.replaceState(null, "", `/j1${query}`);

const yTickLabels = (container: HTMLElement) =>
  [...container.querySelectorAll("figure.chart .recharts-yAxis-tick-labels .recharts-cartesian-axis-tick-value")].map((el) => ({
    text: el.textContent,
    y: Number(el.getAttribute("y")),
  }));

/**
 * uiFixture の 4 クラブ・3 節。首位との差（手で計算した値）
 *   第1節 aa 0 / bb 3 / cc 2 / dd 2
 *   第2節 aa 0 / bb 3 / cc 5 / dd 5
 *   第3節 aa 0 / bb 4 / cc 5 / dd 6
 */
const EXPECTED = [
  { round: 1, j1aa: 0, j1bb: 3, j1cc: 2, j1dd: 2 },
  { round: 2, j1aa: 0, j1bb: 3, j1cc: 5, j1dd: 5 },
  { round: 3, j1aa: 0, j1bb: 4, j1cc: 5, j1dd: 6 },
];

// AC35：首位との差グラフ
describe("AC35 首位との差グラフ", () => {
  const data = seasonFor("j1");
  const ids = data.clubs.map((c) => c.clubId);

  it("第 N 節の値は computeStandings(データ, N) の 1 位の勝ち点 − そのクラブの勝ち点", () => {
    const rows = toChartRows(computeProgress(data), "gap");
    expect(rows).toEqual(EXPECTED);
    for (const row of rows) {
      const standings = computeStandings(data, row.round);
      for (const s of standings) expect(row[s.clubId]).toBe(standings[0].points - s.points);
    }
  });

  it("「首位との差」タブを押すと URL に view=gap が付き、グラフが首位との差になる", () => {
    openAt("");
    render(<CategoryView data={data} />);
    fireEvent.click(screen.getByRole("tab", { name: "首位との差" }));
    expect(window.location.search).toBe("?view=gap");
    expect(screen.getByRole("tab", { name: "首位との差" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("figure", { name: "首位との差" })).toBeInTheDocument();
  });

  it("?view=gap で開くとこのグラフになり、縦軸は 0 が上（目盛りは 0・5・10）", () => {
    openAt("?view=gap");
    const { container } = render(<CategoryView data={data} />);
    expect(screen.getByRole("figure", { name: "首位との差" })).toBeInTheDocument();
    const ticks = yTickLabels(container);
    expect(ticks.map((t) => t.text)).toEqual(["0", "5", "10"]);
    const y = Object.fromEntries(ticks.map((t) => [t.text, t.y]));
    expect(y["0"]).toBeLessThan(y["10"]);
  });

  it("首位のクラブを非表示にしても値は変わらない（右端ラベルの位置も同じ）", () => {
    openAt("?view=gap");
    const all = render(<CategoryView data={data} />);
    const yOf = (c: HTMLElement, id: string) => Number(c.querySelector(`.end-label-${id}`)!.getAttribute("y"));
    // 重なり回避のずらしを除いた、値そのものの位置で比べる
    const base = (c: HTMLElement, id: string) =>
      yOf(c, id) - Number(c.querySelector(`.end-label-${id}`)!.getAttribute("data-offset"));
    const before = base(all.container, "j1dd");
    all.unmount();

    openAt("?view=gap&clubs=j1bb,j1cc,j1dd");
    const hidden = render(<CategoryView data={data} />);
    expect(hidden.container.querySelector(".end-label-j1aa")).toBeNull();
    expect(base(hidden.container, "j1dd")).toBe(before);
    expect(parseViewState("?view=gap&clubs=j1bb,j1cc,j1dd", ids).mode).toBe("gap");
  });

  it("ツールチップは「{クラブ名} {順位}位 首位まで {差}点」で、首位は「首位」", () => {
    const progress = computeProgress(data);
    const clubsById = new Map(data.clubs.map((c) => [c.clubId, c]));
    const { container } = render(
      <ChartTooltip
        active
        label={3}
        payload={ids.map((id) => ({ dataKey: id }))}
        progress={progress}
        clubsById={clubsById}
        highlightedClubId={null}
        mode="gap"
      />,
    );
    const lines = [...container.querySelectorAll(".chart-tooltip-list li")].map((li) =>
      [...li.querySelectorAll("span")].map((s) => s.textContent).filter(Boolean).join(" "),
    );
    expect(lines).toEqual(["J1AA 1位 首位", "J1BB 2位 首位まで 4点", "J1CC 3位 首位まで 5点", "J1DD 4位 首位まで 6点"]);
  });

  it("タブは左右の矢印キーで 3 つを順に切り替えられる", () => {
    openAt("");
    render(<CategoryView data={data} />);
    const tablist = screen.getByRole("tablist", { name: "グラフの種類" });
    fireEvent.keyDown(tablist, { key: "ArrowRight" });
    expect(window.location.search).toBe("?view=rank");
    fireEvent.keyDown(tablist, { key: "ArrowRight" });
    expect(window.location.search).toBe("?view=gap");
    fireEvent.keyDown(tablist, { key: "ArrowRight" });
    expect(window.location.search).toBe("");
    fireEvent.keyDown(tablist, { key: "ArrowLeft" });
    expect(window.location.search).toBe("?view=gap");
  });

  it("view=gap は URL に書き戻せる", () => {
    expect(serializeViewState(parseViewState("?view=gap", ids), ids)).toBe("?view=gap");
  });
});
