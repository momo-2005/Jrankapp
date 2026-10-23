import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { assignDashes, colorDistance, DASH_PATTERNS } from "@/lib/compare";
import { computeStandings } from "@/lib/standings";
import type { SeasonData } from "@/lib/types";
import { seasonFor } from "./uiFixture";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: vi.fn() }),
  notFound: vi.fn(() => {
    throw new Error("NOT_FOUND");
  }),
  redirect: vi.fn(),
}));

// 今季 J1・J2 は第 3 節まで消化。2025 は第 4 節（aa-bb）も終わっていて第 4 節まで消化
const withRound4 = (data: SeasonData, season: string): SeasonData => ({
  ...data,
  season,
  matches: data.matches.map((m) =>
    m.round === 4 ? { ...m, status: "finished", homeScore: 2, awayScore: 1 } : m,
  ),
});
const DATA: Record<string, SeasonData> = {
  "2026-2027:j1": seasonFor("j1"),
  "2026-2027:j2": seasonFor("j2"),
  "2025:j1": withRound4(seasonFor("j1"), "2025"),
  "2025:j2": withRound4(seasonFor("j2"), "2025"),
};

vi.mock("@/lib/data", () => ({
  getAnySeason: (s: string, c: string) => DATA[`${s}:${c}`],
}));

const { default: ComparePage } = await import("@/app/compare/page");

const open = async (items: string, view?: string) =>
  render(await ComparePage({ searchParams: Promise.resolve({ items, ...(view ? { view } : {}) }) } as never));

const curve = (container: HTMLElement, id: string) =>
  container.querySelector(`.compare-line-${id} .recharts-line-curve`)!;

/** 要約表：[項目, 順位, 勝ち点, 試合, 勝分負, 得失点差, 最終] */
function summaryRows() {
  const table = within(screen.getByRole("region", { name: /節終了時点/ })).getByRole("table");
  return within(table)
    .getAllByRole("row")
    .slice(1)
    .map((tr) => [...tr.querySelectorAll("th, td")].map((c) => c.textContent));
}

// AC18：比較ページ
describe("AC18 比較ページ", () => {
  it("2 項目の線がそれぞれのクラブカラーで出て、右端ラベルが「{略称} {シーズン表記}」になる", async () => {
    const { container } = await open("2026-2027:j2:j2aa,2025:j2:j2bb");

    expect(curve(container, "s0")).toHaveAttribute("stroke", DATA["2026-2027:j2"].clubs[0].color);
    expect(curve(container, "s1")).toHaveAttribute("stroke", DATA["2025:j2"].clubs[1].color);
    const labels = [...container.querySelectorAll(".end-label")].map((el) => el.textContent);
    expect(labels).toEqual(["J2AA 2026–27", "J2BB 2025"]);
  });

  it("同じクラブの別シーズンは同じ色の破線、色の違うクラブは実線（鹿島 26–27 / 鹿島 2025 / 水戸 2025 の例）", async () => {
    const { container } = await open("2026-2027:j1:j1aa,2025:j1:j1aa,2025:j2:j2bb");

    const [a, b, c] = ["s0", "s1", "s2"].map((id) => curve(container, id));
    expect(a.getAttribute("stroke")).toBe(b.getAttribute("stroke"));
    expect(a.getAttribute("stroke-dasharray")).toBeNull();
    expect(b).toHaveAttribute("stroke-dasharray", "8 4");
    expect(c.getAttribute("stroke-dasharray")).toBeNull();

    // 項目一覧の線見本もグラフの線と同じ色・種類
    const samples = [...screen.getByRole("list", { name: "比較する項目" }).querySelectorAll(".line-sample line")];
    expect(samples.map((l) => [l.getAttribute("stroke"), l.getAttribute("stroke-dasharray")])).toEqual([
      [a.getAttribute("stroke"), null],
      [b.getAttribute("stroke"), "8 4"],
      [c.getAttribute("stroke"), null],
    ]);
  });

  it("比較節の初期値は消化済みの最大節の小さい方で、順位・勝ち点が computeStandings と一致する", async () => {
    await open("2026-2027:j2:j2aa,2025:j2:j2bb");

    expect(screen.getByRole("slider", { name: "比較する節" })).toHaveValue("3");
    const expected = [
      computeStandings(DATA["2026-2027:j2"], 3).find((r) => r.clubId === "j2aa")!,
      computeStandings(DATA["2025:j2"], 3).find((r) => r.clubId === "j2bb")!,
    ];
    const rows = summaryRows();
    expect(rows.map((r) => [r[1], r[2]])).toEqual(expected.map((e) => [`${e.rank}位`, String(e.points)]));
    // 最終は各項目の消化済みの最大節の時点
    const final = computeStandings(DATA["2025:j2"], 4).find((r) => r.clubId === "j2bb")!;
    expect(rows[1][6]).toBe(`${final.rank}位・勝ち点 ${final.points}（第 4 節）`);
  });

  it("比較節がその項目の消化済みの最大節より後なら「—」", async () => {
    await open("2026-2027:j2:j2aa,2025:j2:j2bb");

    fireEvent.click(screen.getByRole("button", { name: "次の節" }));
    expect(screen.getByRole("slider", { name: "比較する節" })).toHaveValue("4");
    const [current, past] = summaryRows();
    expect(current.slice(1, 6)).toEqual(["—", "—", "—", "—", "—"]);
    const at4 = computeStandings(DATA["2025:j2"], 4).find((r) => r.clubId === "j2bb")!;
    expect(past[1]).toBe(`${at4.rank}位`);
  });

  it("横軸の右端は各項目の消化済みの最大節のうち最大、線は自分の最大節で終わる", async () => {
    const { container } = await open("2026-2027:j2:j2aa,2025:j2:j2bb");
    const xTicks = [...container.querySelectorAll(".recharts-xAxis-tick-labels .recharts-cartesian-axis-tick-value")].map(
      (t) => t.textContent,
    );
    expect(xTicks.at(-1)).toBe("4");
    // ラベルはそれぞれの線の右端に 1 つずつ
    expect(container.querySelectorAll(".end-label-s0")).toHaveLength(1);
    expect(container.querySelectorAll(".end-label-s1")).toHaveLength(1);
  });

  it("項目が 0 のときは「比較するクラブを追加してください」", async () => {
    await open("");
    expect(screen.getByText("比較するクラブを追加してください")).toBeInTheDocument();
    expect(screen.queryByRole("table")).toBeNull();
  });
});

describe("AC18 線の種類の決め方", () => {
  it("色が同じ項目が 6 つあれば 6 種類すべてを使う", () => {
    expect(assignDashes(Array(6).fill("#B71940"))).toEqual([...DASH_PATTERNS]);
  });

  it("近い色（OKLab 距離 0.1 未満）の別クラブは線の種類を変え、遠い色はすべて実線", () => {
    // FC東京と大分（実データで距離 0.01）
    expect(colorDistance("#002F87", "#0D2C84")).toBeLessThan(0.1);
    expect(assignDashes(["#002F87", "#0D2C84"])).toEqual(["", "8 4"]);
    expect(assignDashes(["#B71940", "#1D3A8A", "#00A040"])).toEqual(["", "", ""]);
  });

  it("前にある近い色が使っていない最小の番号を使い、削除後は残りで決め直す", () => {
    // 赤・赤・青・赤 → 赤は ①②③、青は近い色が無いので ①
    expect(assignDashes(["#D8001C", "#D7000F", "#1D3A8A", "#D3000F"])).toEqual(["", "8 4", "", "2 4"]);
    // 先頭の赤を削除したら、残りの赤 2 つは ①②
    expect(assignDashes(["#D7000F", "#1D3A8A", "#D3000F"])).toEqual(["", "", "8 4"]);
  });
});
