import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { CategoryView } from "@/components/CategoryView";
import { computeStandings } from "@/lib/standings";
import { seasonFor } from "./uiFixture";

/** 表に出ている [clubId, 順位, 勝ち点] */
function tableRows(container: HTMLElement) {
  return [...container.querySelectorAll("tr[data-club-id]")].map((tr) => {
    const cells = tr.querySelectorAll("td");
    return [tr.getAttribute("data-club-id"), Number(cells[0].textContent), Number(cells[3].textContent)];
  });
}

// AC6：スライダーを第 N 節に合わせると、順位表が computeStandings(データ, N) と同じ順位・勝ち点になる。
//      初期値は消化済みの最大節
describe("AC6 節スライダー", () => {
  const data = seasonFor("j1");

  it("初期値は消化済みの最大節（第 3 節。第 4 節は未実施）", () => {
    const { container } = render(<CategoryView data={data} section="standings" />);
    const slider = screen.getByRole("slider", { name: "表示する節" });
    expect(slider).toHaveValue("3");
    expect(slider).toHaveAttribute("max", "3");
    expect(screen.getByRole("heading", { name: "第3節終了時点" })).toBeInTheDocument();
    // 手計算：AA 7 点 / BB 3 点（延期 1 試合）/ CC 2 点 / DD 1 点
    expect(tableRows(container)).toEqual([
      ["j1aa", 1, 7],
      ["j1bb", 2, 3],
      ["j1cc", 3, 2],
      ["j1dd", 4, 1],
    ]);
  });

  it.each([1, 2, 3])("第 %i 節に合わせると computeStandings の結果と一致する", (round) => {
    const { container } = render(<CategoryView data={data} section="standings" />);
    fireEvent.change(screen.getByRole("slider", { name: "表示する節" }), { target: { value: String(round) } });
    expect(screen.getByRole("heading", { name: `第${round}節終了時点` })).toBeInTheDocument();
    const expected = computeStandings(data, round).map((r) => [r.clubId, r.rank, r.points]);
    expect(tableRows(container)).toEqual(expected);
  });

  it("第 2 節：勝ち点が同じ CC と DD は得失点差で DD が上（DD −1 / CC −2）", () => {
    const { container } = render(<CategoryView data={data} section="standings" />);
    fireEvent.change(screen.getByRole("slider", { name: "表示する節" }), { target: { value: "2" } });
    // 手計算：CC は 1-1・1-3 で得失点差 −2、DD は 1-1・0-1 で −1
    expect(tableRows(container)).toEqual([
      ["j1aa", 1, 6],
      ["j1bb", 2, 3],
      ["j1dd", 3, 1],
      ["j1cc", 4, 1],
    ]);
  });
});

describe("試合結果が無いとき", () => {
  it("グラフの代わりに「まだ試合結果がありません」と表示する", () => {
    const data = { ...seasonFor("j1"), matches: [] };
    render(<CategoryView data={data} section="chart" />);
    expect(screen.getByText("まだ試合結果がありません")).toBeInTheDocument();
    expect(screen.queryByRole("slider")).toBeNull();
  });
});
