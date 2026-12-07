import { render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ClubDetail } from "@/components/ClubDetail";
import { computeLeagueAverages } from "@/lib/leagueAverage";
import { computeSituationalRecord } from "@/lib/situational";
import { club, match, season } from "./helpers";

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn() }) }));

// AC58 と同じシーズン：a 2–0 b・b 1–1 c・c 0–1 a。d は試合なし
const data = season(["a", "b", "c", "d"], [
  match(1, "a", "b", [2, 0]),
  match(2, "b", "c", [1, 1]),
  match(3, "c", "a", [0, 1]),
]);

function show(clubId: string) {
  render(
    <ClubDetail
      data={data}
      club={club(clubId)}
      situational={computeSituationalRecord(data, clubId)}
      league={computeLeagueAverages(data)}
    />,
  );
}

/** 項目名 dt の項目（div）の中の、値の dd と比較の dd */
function item(regionName: string, label: string) {
  const region = screen.getByRole("region", { name: regionName });
  const dt = within(region).getByText(label, { selector: "dt" });
  const box = dt.parentElement!;
  return { value: dt.nextElementSibling as HTMLElement, vs: box.querySelector(".vs-league") as HTMLElement | null };
}

/** 成績の表の、行見出しが label の行（AC153） */
function tableRow(regionName: string, label: string) {
  const region = screen.getByRole("region", { name: regionName });
  return within(region).getByRole("rowheader", { name: label }).parentElement!;
}

describe("AC59 リーグ平均との比較（表示）", () => {
  it("a の要約の勝ち点は緑で「▲ 1試合平均 3.00点（リーグ平均 1.33点）」", () => {
    show("a");
    const { value, vs } = item("現在の成績", "勝ち点");
    expect(value.textContent).toBe("6");
    expect(value.className).toContain("tone-better");
    expect(vs!.textContent).toBe("▲ 1試合平均 3.00点（リーグ平均 1.33点）（リーグ平均より良い）");
    expect(vs!.querySelector(".visually-hidden")!.textContent).toBe("（リーグ平均より良い）");
  });

  it("b の記録の無得点「1試合」は赤で「▼ リーグ平均 0.7」（無得点は少ない方が良い）", () => {
    show("b");
    const { value, vs } = item("記録", "無得点");
    expect(value.textContent).toBe("1試合");
    expect(value.className).toContain("tone-worse");
    expect(vs!.textContent).toBe("▼ リーグ平均 0.7（リーグ平均より悪い）");
  });

  it("画面の桁で同じなら色が変わらず「＝ リーグ平均 …」（得失点差：平均 0.0、c の 0 ではなく a で確認）", () => {
    // 得失点差の平均は 0。a は +3 で良い、b は −2 で悪い
    show("a");
    const gd = item("現在の成績", "得失点差");
    expect(gd.value.className).toContain("tone-better");
    expect(gd.vs!.textContent).toBe("▲ リーグ平均 0.0（リーグ平均より良い）");
  });

  it("平均並みは色を付けず「＝」", () => {
    // 4 クラブが全試合 1–1 なら、どのクラブの 1 試合平均勝ち点も平均（1.00）と同じ
    const even = season(["a", "b", "c", "d"], [match(1, "a", "b", [1, 1]), match(1, "c", "d", [1, 1])]);
    render(<ClubDetail data={even} club={club("a")} league={computeLeagueAverages(even)} />);
    const { value, vs } = item("現在の成績", "勝ち点");
    expect(value.className).not.toMatch(/tone-/);
    expect(vs!.textContent).toBe("＝ 1試合平均 1.00点（リーグ平均 1.00点）（リーグ平均並み）");
  });

  it("直近5試合は丸の色を変えず「▲ 勝ち点 6（リーグ平均 2.7）」", () => {
    show("a");
    const box = screen.getByText("直近5試合", { selector: "dt" }).parentElement!;
    const vs = box.querySelector(".vs-league")!;
    expect(vs.textContent).toBe("▲ 勝ち点 6（リーグ平均 2.7）（リーグ平均より良い）");
    expect(vs.querySelector(".tone-better")!.textContent).toBe("勝ち点 6");
  });

  it("上位・下位・条件別の各行は、1試合平均の値に色が付き、その下に「▲ 平均 1.33」の形（AC153）。試合なしの行には比較が出ない", () => {
    show("a");
    const night = tableRow("条件別の成績", "ナイトゲーム（17時以降）");
    const value = night.querySelector(".record-average-value")!;
    expect(value.textContent).toBe("3.00");
    expect(value.className).toContain("tone-better");
    expect(night.querySelector(".vs-league")!.textContent).toBe("▲ 平均 1.33（リーグ平均より良い）");
    const day = tableRow("条件別の成績", "デーゲーム（17時より前）");
    expect(day.querySelector("td")!.textContent).toBe("試合なし");
    expect(day.querySelector(".vs-league")).toBeNull();
    const region = screen.getByRole("region", { name: "上位・下位との相性" });
    const lines = [...region.querySelectorAll(".vs-league")].map((el) => el.textContent);
    expect(lines.length).toBeGreaterThan(0);
    for (const line of lines) expect(line).toMatch(/^(▲|▼|＝) 平均 \d\.\d\d（リーグ平均(より良い|より悪い|並み)）$/);
  });

  it("最終勝ち点の見込み・現在の順位・試合・成績・次の試合には比較が出ない", () => {
    render(<ClubDetail data={data} club={club("a")} league={computeLeagueAverages(data)} />);
    for (const label of ["最終勝ち点の見込み", "現在の順位", "試合", "成績", "次の試合"]) {
      const box = screen.getByText(label, { selector: "dt" }).parentElement!;
      expect(box.querySelector(".vs-league")).toBeNull();
    }
  });

  it("自クラブの消化済みの試合が 0（d）なら、記録の「0試合」にも比較が出ない", () => {
    show("d");
    expect(item("記録", "最長連勝").value.textContent).toBe("0試合");
    expect(document.querySelector(".vs-league")).toBeNull();
    expect(document.querySelector(".tone-better, .tone-worse")).toBeNull();
  });

  it("league を渡さなければ比較は 1 つも出ない", () => {
    render(<ClubDetail data={data} club={club("a")} />);
    expect(document.querySelector(".vs-league")).toBeNull();
    expect(document.querySelector(".tone-better, .tone-worse")).toBeNull();
  });
});
