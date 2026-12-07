import { readFileSync } from "node:fs";
import path from "node:path";
import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CategoryView } from "@/components/CategoryView";
import { seasonFor } from "./uiFixture";

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn() }) }));

/** globals.css をそのままページに読み込み、セレクタの優先度まで含めて効き方を確かめる。
 * 選んでいないセクションを隠す指定（AC44）も効くので、要素は hidden: true で探す */
let style: HTMLStyleElement;
beforeEach(() => {
  window.localStorage.clear();
  style = document.createElement("style");
  style.textContent = readFileSync(path.join(process.cwd(), "app/globals.css"), "utf8");
  document.head.appendChild(style);
});
afterEach(() => style.remove());

/** 順位表の前節比のセル（2 列目）を、表示の文字ごとに */
function rankChangeCells() {
  const table = screen.getAllByRole("table", { hidden: true })[0];
  const cells = [...table.querySelectorAll("tbody tr")].map((tr) => tr.querySelectorAll("td")[1] as HTMLElement);
  return {
    up: cells.filter((td) => td.textContent!.startsWith("↑")),
    down: cells.filter((td) => td.textContent!.startsWith("↓")),
    same: cells.filter((td) => td.textContent === "–"),
  };
}

const color = (el: HTMLElement) => getComputedStyle(el).color;

// AC81：前節比の文字色
describe("AC81 前節比の文字色", () => {
  it("上がったセルは --win、下がったセルは --loss、変わらないセルはほかの数字の列と同じ --ink-muted", () => {
    // uiFixture の j1 は第 3 節で順位が入れ替わる（初期表示はスライダーが消化済みの最大節＝第 3 節）
    render(<CategoryView data={seasonFor("j1")} section="standings" />);
    const { up, down } = rankChangeCells();
    expect(up.length).toBeGreaterThan(0);
    expect(down.length).toBeGreaterThan(0);

    for (const td of up) expect(color(td)).toBe("var(--win)");
    for (const td of down) expect(color(td)).toBe("var(--loss)");

    // 同じ行の「試合」列（td.num）と比べ、変わらないセルは数字の列の色のまま
    const table = screen.getAllByRole("table", { hidden: true })[0];
    const playedCell = table.querySelector("tbody tr")!.querySelectorAll("td")[4] as HTMLElement;
    expect(color(playedCell)).toBe("var(--ink-muted)");
  });

  it("第 1 節では全クラブが – で、どのセルも --ink-muted", () => {
    const data = seasonFor("j1");
    render(<CategoryView data={data} section="standings" />);
    // 第 3 節 → 第 1 節
    const prev = screen.getByRole("button", { name: "前の節", hidden: true });
    fireEvent.click(prev);
    fireEvent.click(prev);
    expect(prev).toBeDisabled();
    const { up, down, same } = rankChangeCells();
    expect(up).toHaveLength(0);
    expect(down).toHaveLength(0);
    expect(same.length).toBe(data.clubs.length);
    for (const td of same) expect(color(td)).toBe("var(--ink-muted)");
  });
});
