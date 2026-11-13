import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { CategoryView } from "@/components/CategoryView";
import { rankChangeLabel } from "@/components/StandingsTable";
import { seasonFor } from "./uiFixture";

const headers = () =>
  within(screen.getByRole("region", { name: /節終了時点/ }))
    .getAllByRole("columnheader")
    .map((th) => th.textContent);

/** [clubId, 前節比] */
const changes = (container: HTMLElement) =>
  [...container.querySelectorAll("tr[data-club-id]")].map((tr) => [
    tr.getAttribute("data-club-id"),
    tr.querySelectorAll("td")[1].textContent,
  ]);

const markerX = (container: HTMLElement) =>
  container.querySelector(".round-marker line, line.round-marker")?.getAttribute("x1");

// AC10：列が 順位 / 前節比 / クラブ名 / 勝ち点 / … の順。前節比は第 N−1 節からの順位の変化（第 1 節は –）。
//       前後ボタンで 1 節ずつ動き、端では押せない。選んだ節にグラフの縦の補助線が出る
describe("AC10 順位表の前節比とスライダー連動", () => {
  const data = seasonFor("j1");

  // 列の全体（平均勝ち点・直近 5 試合を含む）は AC45 で決まる
  it("列は 順位 / 前節比 / クラブ / 勝ち点 / 試合 / 勝 / 分 / 負 / 得点 / 失点 / 得失点差 / 平均勝ち点 / 直近 5 試合 の順", () => {
    render(<CategoryView data={data} />);
    expect(headers()).toEqual([
      "順位",
      "前節比",
      "クラブ",
      "勝ち点",
      "試合",
      "勝",
      "分",
      "負",
      "得点",
      "失点",
      "得失点差",
      "平均勝ち点",
      "直近 5 試合",
    ]);
  });

  it("前節比：第 3 節（手計算：第 2 節 AA1・BB2・DD3・CC4 → 第 3 節 AA1・BB2・CC3・DD4）", () => {
    const { container } = render(<CategoryView data={data} />);
    expect(changes(container)).toEqual([
      ["j1aa", "–"],
      ["j1bb", "–"],
      ["j1cc", "↑1"],
      ["j1dd", "↓1"],
    ]);
  });

  it("第 1 節の前節比はすべて –", () => {
    const { container } = render(<CategoryView data={data} />);
    fireEvent.change(screen.getByRole("slider", { name: "表示する節" }), { target: { value: "1" } });
    expect(changes(container).map(([, change]) => change)).toEqual(["–", "–", "–", "–"]);
  });

  it("前節比の表記：上昇・下降・変化なし", () => {
    expect(rankChangeLabel(5, 3)).toBe("↑2");
    expect(rankChangeLabel(3, 4)).toBe("↓1");
    expect(rankChangeLabel(2, 2)).toBe("–");
    expect(rankChangeLabel(undefined, 2)).toBe("–");
  });

  it("前後ボタンで 1 節ずつ動き、端では押せない", () => {
    render(<CategoryView data={data} />);
    const prev = screen.getByRole("button", { name: "前の節" });
    const next = screen.getByRole("button", { name: "次の節" });
    expect(next).toBeDisabled(); // 初期値は最大節（3）
    fireEvent.click(prev);
    expect(screen.getByRole("heading", { name: "第2節終了時点" })).toBeInTheDocument();
    fireEvent.click(prev);
    expect(screen.getByRole("heading", { name: "第1節終了時点" })).toBeInTheDocument();
    expect(prev).toBeDisabled();
    fireEvent.click(next);
    expect(screen.getByRole("heading", { name: "第2節終了時点" })).toBeInTheDocument();
  });

  it("グラフの縦の補助線が選んだ節へ動く", () => {
    const { container } = render(<CategoryView data={data} />);
    const atLast = markerX(container);
    expect(atLast).toBeTruthy();
    fireEvent.change(screen.getByRole("slider", { name: "表示する節" }), { target: { value: "1" } });
    const atFirst = markerX(container);
    expect(Number(atFirst)).toBeLessThan(Number(atLast));
  });

  // 幅が狭いときも列は隠さず横スクロールにする（spec 4 章 画面 2・AC45）
  it("どの列も幅が狭いときに隠す対象になっていない", () => {
    const { container } = render(<CategoryView data={data} />);
    expect(container.querySelectorAll(".standings .hide-narrow")).toHaveLength(0);
  });
});
