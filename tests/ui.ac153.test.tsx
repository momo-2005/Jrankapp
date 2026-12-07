import { render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ClubDetail } from "@/components/ClubDetail";
import { computeLeagueAverages } from "@/lib/leagueAverage";
import { computeSituationalRecord } from "@/lib/situational";
import type { Match } from "@/lib/types";
import { club, match, season } from "./helpers";

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn() }) }));

const pad = (n: number) => `c${String(n).padStart(2, "0")}`;
const others = Array.from({ length: 19 }, (_, i) => pad(i + 1));

/** AC41 と同じ 20 クラブ。x は上位に 2勝1分1敗・下位に 3勝0分0敗 */
function twenty() {
  const setup: Match[] = Array.from({ length: 9 }, (_, i) => match(1, pad(i + 1), pad(i + 11), [5, 0]));
  const x: Match[] = [
    match(2, "x", "c01", [1, 0]),
    match(3, "c02", "x", [0, 2]),
    match(4, "x", "c03", [1, 1]),
    match(5, "c04", "x", [1, 0]),
    match(6, "x", "c11", [1, 0]),
    match(7, "c12", "x", [0, 1]),
    match(8, "x", "c13", [2, 0]),
  ];
  return season(["x", ...others], [...setup, ...x]);
}

const region = (name: string) => screen.getByRole("region", { name });
const columnHeaders = (name: string) =>
  within(region(name))
    .getAllByRole("columnheader")
    .map((th) => th.textContent);

// AC153：成績の表
describe("AC153 成績の表", () => {
  it("相性・条件別の欄に table が 1 つずつ。列見出しは 相手/条件・試合・勝分負・1試合平均", () => {
    const d = twenty();
    render(<ClubDetail data={d} club={club("x")} situational={computeSituationalRecord(d, "x")} />);
    expect(within(region("上位・下位との相性")).getAllByRole("table")).toHaveLength(1);
    expect(within(region("条件別の成績")).getAllByRole("table")).toHaveLength(1);
    expect(columnHeaders("上位・下位との相性")).toEqual(["相手", "試合", "勝分負", "1試合平均"]);
    expect(columnHeaders("条件別の成績")).toEqual(["条件", "試合", "勝分負", "1試合平均"]);
  });

  it("上位の行は 試合 4・2勝1分1敗・1.75。勝分負の横棒は aria-hidden で 50%・25%・25%", () => {
    const d = twenty();
    render(<ClubDetail data={d} club={club("x")} />);
    const th = within(region("上位・下位との相性")).getByRole("rowheader", { name: "上位（1〜10位）" });
    expect(th.getAttribute("scope")).toBe("row");
    const cells = [...th.parentElement!.querySelectorAll("td")];
    expect(cells.map((td) => td.textContent)).toEqual(["4", "2勝1分1敗", "1.75"]);
    const bar = cells[1].querySelector(".wdl-bar")!;
    expect(bar.getAttribute("aria-hidden")).toBe("true");
    expect([...bar.children].map((el) => (el as HTMLElement).style.width)).toEqual(["50%", "25%", "25%"]);
  });

  it("0 試合の行は colspan=3 の 1 つのセルに「試合なし」", () => {
    const d = season(["a", "b", "c", "d", "e"], [
      match(1, "a", "b", [1, 0]),
      match(2, "a", "c", [1, 0]),
      match(3, "b", "d", [2, 0]),
      match(4, "c", "e", [2, 0]),
    ]);
    render(<ClubDetail data={d} club={club("a")} />);
    const th = within(region("上位・下位との相性")).getByRole("rowheader", { name: "下位（4〜5位）" });
    const cells = th.parentElement!.querySelectorAll("td");
    expect(cells).toHaveLength(1);
    expect(cells[0].getAttribute("colspan")).toBe("3");
    expect(cells[0].textContent).toBe("試合なし");
  });

  it("条件別には「間隔」「曜日」「時間帯」のまとまりの行（scope=rowgroup）が、行見出しの前にある", () => {
    const d = twenty();
    render(<ClubDetail data={d} club={club("x")} situational={computeSituationalRecord(d, "x")} />);
    const order = [...region("条件別の成績").querySelectorAll("tbody th")].map(
      (th) => `${th.getAttribute("scope")}:${th.textContent}`,
    );
    expect(order).toEqual([
      "rowgroup:間隔",
      "row:中3日以下",
      "row:中4〜6日",
      "row:中7日以上",
      "rowgroup:曜日",
      "row:平日",
      "row:土日",
      "rowgroup:時間帯",
      "row:デーゲーム（17時より前）",
      "row:ナイトゲーム（17時以降）",
    ]);
  });

  it("リーグ平均を渡すと、1試合平均の値に色が付き、その下に「▲ 平均 x.xx」と読み上げ用の文が出る", () => {
    // AC58 と同じシーズン：a 2–0 b・b 1–1 c・c 0–1 a（a のナイトゲームは 2 試合 2 勝、リーグ平均 1.33）
    const d = season(["a", "b", "c", "d"], [match(1, "a", "b", [2, 0]), match(2, "b", "c", [1, 1]), match(3, "c", "a", [0, 1])]);
    render(
      <ClubDetail data={d} club={club("a")} situational={computeSituationalRecord(d, "a")} league={computeLeagueAverages(d)} />,
    );
    const th = within(region("条件別の成績")).getByRole("rowheader", { name: "ナイトゲーム（17時以降）" });
    const cell = th.parentElement!.querySelector(".record-average")!;
    expect(cell.querySelector(".record-average-value")!.className).toContain("tone-better");
    const vs = cell.querySelector(".vs-league")!;
    expect(vs.tagName).toBe("SPAN");
    expect(vs.textContent).toBe("▲ 平均 1.33（リーグ平均より良い）");
  });
});
