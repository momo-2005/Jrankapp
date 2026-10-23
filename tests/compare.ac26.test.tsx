import { fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { CategoryView } from "@/components/CategoryView";
import { CompareChart, CompareTooltip } from "@/components/CompareChart";
import type { CompareSeries } from "@/lib/compare";
import { computeRankLine, parseLines, referenceSeasons, type RankLine } from "@/lib/rankLines";
import { computeProgress } from "@/lib/standings";
import type { SeasonData } from "@/lib/types";
import { seasonFor } from "./uiFixture";

const { replace } = vi.hoisted(() => ({ replace: vi.fn() }));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace }),
  notFound: vi.fn(() => {
    throw new Error("NOT_FOUND");
  }),
  redirect: vi.fn(),
}));

/**
 * uiFixture の J2（第 3 節まで消化）。最終順位は AA 7 点 / BB 3 点 / CC 2 点 / DD 1 点。
 * 最終 2 位の BB の節ごとの勝ち点は 0 → 3 → 3
 */
const ref1: SeasonData = { ...seasonFor("j2"), season: "2025" };

/**
 * 第 2 節の BB 3-1 CC を 1-1 にしたもの。最終順位は AA 7 / CC 3 / DD 1（得失点差 −1）/ BB 1（−2）。
 * 最終 2 位の CC の節ごとの勝ち点は 1 → 2 → 3
 */
const ref2: SeasonData = {
  ...ref1,
  season: "2024",
  matches: ref1.matches.map((m) => (m.matchId === "j2-2a" ? { ...m, homeScore: 1, awayScore: 1 } : m)),
};

/** 第 1 節だけのシーズン。第 1 節終了時は AA 3 / CC 1 / DD 1 / BB 0 → 2 位は（勝ち点・得失点差・得点が同じなので clubId 順で）CC の 1 点 */
const shortRef: SeasonData = { ...ref1, season: "2023", matches: ref1.matches.filter((m) => m.round === 1) };

/** クラブ数が今季（4）と違う過去シーズン。参考にしない */
const bigger: SeasonData = {
  ...ref1,
  season: "2022",
  clubs: [...ref1.clubs, { ...ref1.clubs[0], clubId: "j2ee" }],
};

const CURRENT: Record<string, SeasonData> = { j1: seasonFor("j1"), j2: seasonFor("j2"), j3: seasonFor("j3") };

vi.mock("@/lib/data", () => ({
  getAnySeason: (s: string, c: string) => (s === "2026-2027" ? CURRENT[c] : undefined),
  getSeason: (c: string) => CURRENT[c],
  // J2 だけ過去シーズンがある（J1・J3 のラインは参考シーズンが無いので出ない）
  getPastSeasonsOf: (c: string) => (c === "j2" ? [ref1, ref2, bigger] : []),
  getPastSeason: (s: string, c: string) => (c === "j2" ? ({ "2025": ref1, "2024": ref2 } as Record<string, SeasonData>)[s] : undefined),
}));

const { default: ComparePage } = await import("@/app/compare/page");

const open = async (query: Record<string, string>) =>
  render(await ComparePage({ searchParams: Promise.resolve(query) } as never));

const ITEM = "2026-2027:j2:j2aa";

beforeEach(() => {
  replace.mockClear();
});

// AC26：比較ページで順位ラインを追加して重ねる
describe("AC26 順位ラインの値", () => {
  it("参考シーズンごとの最終 2 位のクラブの勝ち点を節ごとに平均する（BB 0,3,3 と CC 1,2,3 → 0.5, 2.5, 3）", () => {
    expect(computeRankLine({ category: "j2", rank: 2 }, [ref1, ref2])?.values).toEqual([0.5, 2.5, 3]);
  });

  it("第 N 節の無いシーズンは、その節の平均から外す", () => {
    expect(computeRankLine({ category: "j2", rank: 2 }, [ref1, shortRef])?.values).toEqual([0.5, 3, 3]);
  });

  it("参考シーズンが無ければラインは作らない", () => {
    expect(computeRankLine({ category: "j2", rank: 2 }, [])).toBeNull();
  });

  it("参考シーズンは、同じカテゴリでクラブ数が現行シーズンのそのカテゴリと同じ過去シーズンだけ", () => {
    const otherCategory = { ...seasonFor("j1"), season: "2025" };
    expect(referenceSeasons(CURRENT.j2, [ref1, otherCategory, bigger, ref2])).toEqual([ref1, ref2]);
  });

  it("lines は表に無いライン・重複を無視し、4 本めより後も無視する", () => {
    expect(parseLines("j2:2,j2:2,j9:1,j1:5,j1:1,j1:17,j2:6,j3:2")).toEqual([
      { category: "j2", rank: 2 },
      { category: "j1", rank: 1 },
      { category: "j1", rank: 17 },
    ]);
  });
});

describe("AC26 比較ページの表示と操作", () => {
  it("lines=j2:2 で開くと、灰色の点線と右端ラベル「J2 自動昇格ライン」が出て、一覧と要約表にも並ぶ", async () => {
    const { container } = await open({ items: ITEM, lines: "j2:2" });
    expect([...container.querySelectorAll(".rank-line-label")].map((el) => el.textContent)).toEqual([
      "J2 自動昇格ライン",
    ]);
    const curve = container.querySelector(".rank-line .recharts-line-curve");
    expect(curve).toHaveAttribute("stroke", "var(--ink-muted)");
    expect(curve).toHaveAttribute("stroke-dasharray", "3 3");

    const list = screen.getByRole("list", { name: "比較する項目" });
    expect(within(list).getByText("J2 自動昇格ライン")).toBeInTheDocument();
    expect(within(list).getByRole("button", { name: "J2 自動昇格ラインを削除" })).toBeInTheDocument();

    // 比較節の初期値は第 3 節。順位〜得失点差は「—」、勝ち点は小数 1 桁
    const row = screen.getByRole("rowheader", { name: "J2 自動昇格ライン" }).closest("tr")!;
    expect([...row.querySelectorAll("td")].map((td) => td.textContent)).toEqual([
      "—",
      "3.0",
      "—",
      "—",
      "—",
      "勝ち点 3.0（第 3 節）",
    ]);
  });

  it("参考シーズンが無いライン（J1）は URL にあっても出ない", async () => {
    const { container } = await open({ items: ITEM, lines: "j1:1" });
    expect(container.querySelectorAll(".rank-line")).toHaveLength(0);
    expect(screen.queryByText("J1 優勝ライン")).toBeNull();
  });

  it("参考シーズンが無いラインは 3 本の数に入れず、追加し直すと URL から消える", async () => {
    // J1・J3 のラインは参考シーズンが無い。残りの J2 の 1 本だけが使われ、あと 2 本追加できる
    await open({ items: ITEM, lines: "j1:1,j3:2,j3:6,j2:2" });
    const form = screen.getByRole("form", { name: "順位ラインを追加" });
    fireEvent.change(within(form).getByRole("combobox", { name: "ライン" }), { target: { value: "j2:6" } });
    fireEvent.click(within(form).getByRole("button", { name: "追加" }));
    expect(replace).toHaveBeenCalledWith(`/compare?items=${ITEM}&lines=j2:2,j2:6`, { scroll: false });
  });

  it("ラインを選んで「追加」すると URL の lines に足される", async () => {
    await open({ items: ITEM, lines: "j2:2" });
    const form = screen.getByRole("form", { name: "順位ラインを追加" });
    const select = within(form).getByRole("combobox", { name: "ライン" });
    expect(within(select).getByRole("option", { name: "J2 プレーオフライン（6位）" })).toBeInTheDocument();
    fireEvent.change(select, { target: { value: "j2:6" } });
    fireEvent.click(within(form).getByRole("button", { name: "追加" }));
    expect(replace).toHaveBeenCalledWith(`/compare?items=${ITEM}&lines=j2:2,j2:6`, { scroll: false });
  });

  it("同じラインがあるとき・3 本あるときは「追加」を押せない", async () => {
    await open({ items: ITEM, lines: "j2:2" });
    let form = screen.getByRole("form", { name: "順位ラインを追加" });
    fireEvent.change(within(form).getByRole("combobox", { name: "ライン" }), { target: { value: "j2:2" } });
    expect(within(form).getByRole("button", { name: "追加" })).toBeDisabled();

    document.body.innerHTML = "";
    // 4 クラブのフィクスチャでは 6 位・17 位のラインは値が無く無視されるので、平均と年ごとで 3 本にする（AC27）
    await open({ items: ITEM, lines: "j2:2,j2:2:2025,j2:2:2024" });
    form = screen.getByRole("form", { name: "順位ラインを追加" });
    fireEvent.change(within(form).getByRole("combobox", { name: "ライン" }), { target: { value: "j3:2" } });
    expect(within(form).getByRole("button", { name: "追加" })).toBeDisabled();
  });

  it("「×」で削除すると URL の lines から外れる（最後の 1 本なら lines ごと省略）", async () => {
    await open({ items: ITEM, lines: "j2:2" });
    fireEvent.click(screen.getByRole("button", { name: "J2 自動昇格ラインを削除" }));
    expect(replace).toHaveBeenCalledWith(`/compare?items=${ITEM}`, { scroll: false });
  });

  it("順位推移では線を引かない（一覧には残る）", async () => {
    const { container } = await open({ items: ITEM, lines: "j2:2", view: "rank" });
    expect(container.querySelectorAll(".rank-line")).toHaveLength(0);
    expect(within(screen.getByRole("list", { name: "比較する項目" })).getByText("J2 自動昇格ライン")).toBeInTheDocument();
  });

  it("クラブの項目が 0 なら、ラインだけでもグラフは出さず「比較するクラブを追加してください」", async () => {
    const { container } = await open({ lines: "j2:2" });
    expect(screen.getByText("比較するクラブを追加してください")).toBeInTheDocument();
    expect(container.querySelectorAll(".rank-line")).toHaveLength(0);
    expect(within(screen.getByRole("list", { name: "比較する項目" })).getByText("J2 自動昇格ライン")).toBeInTheDocument();
  });

  it("画面 1 のグラフには順位ラインが出ない", () => {
    const { container } = render(<CategoryView data={CURRENT.j2} />);
    expect(container.querySelectorAll(".rank-line, .rank-line-label")).toHaveLength(0);
  });
});

describe("AC26 グラフとツールチップ", () => {
  const data = CURRENT.j2;
  const club = data.clubs.find((c) => c.clubId === "j2aa")!;
  const series: CompareSeries[] = [
    {
      id: "s0",
      item: { season: data.season, category: "j2", clubId: "j2aa" },
      club,
      progress: computeProgress(data),
      clubCount: data.clubs.length,
      dash: "",
    },
  ];
  const line = (rank: number, values: (number | null)[]): RankLine => ({
    category: "j2",
    rank,
    key: `l_j2_${rank}`,
    name: rank === 2 ? "J2 自動昇格ライン" : "J2 残留ライン",
    clubCountNote: null,
    values,
  });

  it("勝ち点軸の上端はラインの値も含める（クラブの最大 7 点 → 10、ラインが 12 点なら 15）", () => {
    const { container } = render(<CompareChart series={series} rankLines={[line(2, [3, 8, 12, 15])]} mode="points" />);
    const ticks = [...container.querySelectorAll(".recharts-yAxis-tick-labels .recharts-cartesian-axis-tick-value")];
    // 横軸は第 3 節まで。範囲外の第 4 節（15 点）は上端に含めない
    expect(ticks.at(-1)?.textContent).toBe("15");
  });

  it("右端ラベルは同じ節で終わるクラブのラベルと 12px 以上離れる", () => {
    // AA は第 3 節で 7 点。ラインも 7 点と 6.5 点で終わる
    const { container } = render(
      <CompareChart series={series} rankLines={[line(2, [3, 5, 7]), line(17, [2, 4, 6.5])]} mode="points" />,
    );
    const ys = [...container.querySelectorAll(".end-label, .rank-line-label")]
      .map((el) => Number(el.getAttribute("y")))
      .sort((a, b) => a - b);
    expect(ys).toHaveLength(3);
    for (let i = 1; i < ys.length; i++) expect(ys[i] - ys[i - 1]).toBeGreaterThanOrEqual(12);
  });

  it("ツールチップの最後に「{カテゴリ} {ライン名} {値（小数 1 桁）}」が出る", () => {
    const lines = [line(2, [0.5, 2.5, 3]), line(17, [0, 1, 1])];
    const { container } = render(<CompareTooltip series={series} rankLines={lines} round={2} />);
    expect(container.querySelectorAll(".chart-tooltip-list li")).toHaveLength(1);
    expect([...container.querySelectorAll(".chart-tooltip-lines li")].map((li) => li.textContent)).toEqual([
      "J2 自動昇格ライン2.5",
      "J2 残留ライン1.0",
    ]);
  });
});
