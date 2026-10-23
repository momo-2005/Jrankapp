import { fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { lineRefKey, parseLines } from "@/lib/rankLines";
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

/** 最終 2 位は BB（節ごとに 0 → 3 → 3）。4 クラブ＝今季と同じ */
const s2025: SeasonData = { ...seasonFor("j2"), season: "2025" };
/** 第 2 節の BB 3-1 CC を 1-1 にしたもの。最終 2 位は CC（1 → 2 → 3）。4 クラブ */
const s2024: SeasonData = {
  ...s2025,
  season: "2024",
  matches: s2025.matches.map((m) => (m.matchId === "j2-2a" ? { ...m, homeScore: 1, awayScore: 1 } : m)),
};
/** 5 クラブ（今季と違う）。試合の無い EE が最下位になり、最終 2 位は BB（0 → 3 → 3） */
const s2022: SeasonData = { ...s2025, season: "2022", clubs: [...s2025.clubs, { ...s2025.clubs[0], clubId: "j2ee" }] };
/** 第 1 節だけ。最終（第 1 節）2 位は CC の 1 点 */
const s2021: SeasonData = { ...s2025, season: "2021", matches: s2025.matches.filter((m) => m.round === 1) };

const CURRENT: Record<string, SeasonData> = { j1: seasonFor("j1"), j2: seasonFor("j2"), j3: seasonFor("j3") };
const PAST: Record<string, SeasonData> = { "2025": s2025, "2024": s2024, "2022": s2022, "2021": s2021 };

vi.mock("@/lib/data", () => ({
  getAnySeason: (s: string, c: string) => (s === "2026-2027" ? CURRENT[c] : c === "j2" ? PAST[s] : undefined),
  getSeason: (c: string) => CURRENT[c],
  getPastSeason: (s: string, c: string) => (c === "j2" ? PAST[s] : undefined),
  getPastSeasonsOf: (c: string) => (c === "j2" ? Object.values(PAST) : []),
}));

const { default: ComparePage } = await import("@/app/compare/page");

const open = async (query: Record<string, string>) =>
  render(await ComparePage({ searchParams: Promise.resolve(query) } as never));

const ITEM = "2026-2027:j2:j2aa";
const labels = (container: HTMLElement) =>
  [...container.querySelectorAll(".rank-line-label")].map((el) => el.textContent);
const rowCells = (name: string) =>
  [...screen.getByRole("rowheader", { name }).closest("tr")!.querySelectorAll("td")].map((td) => td.textContent);
const lineForm = () => screen.getByRole("form", { name: "順位ラインを追加" });

beforeEach(() => {
  replace.mockClear();
});

// AC27：年ごとの順位ライン
describe("AC27 年ごとの順位ライン", () => {
  it("lines=j2:2:2024 は、2024 年の最終 2 位（CC）の勝ち点そのものの線「J2 自動昇格ライン 2024」になる", async () => {
    const { container } = await open({ items: ITEM, lines: "j2:2:2024" });
    expect(labels(container)).toEqual(["J2 自動昇格ライン 2024"]);
    expect(within(screen.getByRole("list", { name: "比較する項目" })).getByText("J2 自動昇格ライン 2024")).toBeInTheDocument();
    // 比較節の初期値は第 3 節。CC は第 3 節で 3 点
    expect(rowCells("J2 自動昇格ライン 2024")).toEqual(["—", "3.0", "—", "—", "—", "勝ち点 3.0（第 3 節）"]);
  });

  it("平均と年ごとは別のラインとして同時に出せる", async () => {
    const { container } = await open({ items: ITEM, lines: "j2:2,j2:2:2025" });
    expect(labels(container)).toEqual(["J2 自動昇格ライン", "J2 自動昇格ライン 2025"]);
  });

  it("年ごとのラインはそのシーズンの消化済みの最大節で終わる（2021 は第 1 節まで）", async () => {
    const { container } = await open({ items: ITEM, lines: "j2:2:2021" });
    expect(labels(container)).toEqual(["J2 自動昇格ライン 2021"]);
    expect(rowCells("J2 自動昇格ライン 2021")).toEqual(["—", "—", "—", "—", "—", "勝ち点 1.0（第 1 節）"]);
  });

  it("シーズンの候補は「平均」とデータのある過去シーズン（新しい順）。クラブ数が違う年はクラブ数を添える", async () => {
    await open({ items: ITEM });
    fireEvent.change(within(lineForm()).getByRole("combobox", { name: "ライン" }), { target: { value: "j2:2" } });
    const seasons = within(within(lineForm()).getByRole("combobox", { name: "シーズン" })).getAllByRole("option");
    expect(seasons.map((o) => o.textContent)).toEqual(["平均", "2025", "2024", "2022（5クラブ）", "2021"]);
  });

  it("シーズンを選んで「追加」すると lines に {category}:{順位}:{season} が足される", async () => {
    await open({ items: ITEM, lines: "j2:2" });
    fireEvent.change(within(lineForm()).getByRole("combobox", { name: "ライン" }), { target: { value: "j2:2" } });
    fireEvent.change(within(lineForm()).getByRole("combobox", { name: "シーズン" }), { target: { value: "2025" } });
    fireEvent.click(within(lineForm()).getByRole("button", { name: "追加" }));
    expect(replace).toHaveBeenCalledWith(`/compare?items=${ITEM}&lines=j2:2,j2:2:2025`, { scroll: false });
  });

  it("ラインを選び直すとシーズンは「平均」に戻る", async () => {
    await open({ items: ITEM });
    const form = lineForm();
    fireEvent.change(within(form).getByRole("combobox", { name: "ライン" }), { target: { value: "j2:2" } });
    fireEvent.change(within(form).getByRole("combobox", { name: "シーズン" }), { target: { value: "2025" } });
    fireEvent.change(within(form).getByRole("combobox", { name: "ライン" }), { target: { value: "j2:6" } });
    expect(within(form).getByRole("combobox", { name: "シーズン" })).toHaveValue("");
  });

  it("クラブ数が今季と違う年のラインには赤い注意書きが出る（同じ年には出ない）", async () => {
    const { container } = await open({ items: ITEM, lines: "j2:2:2022,j2:2:2025" });
    const notes = [...container.querySelectorAll(".line-notes li")].map((li) => li.textContent);
    expect(notes).toEqual(["2022 は 5 クラブ（今季は 4 クラブ）のため、順位の意味が今季と違います"]);
  });

  it("平均と年ごとを合わせて 3 本あると「追加」を押せない", async () => {
    await open({ items: ITEM, lines: "j2:2,j2:2:2025,j2:2:2024" });
    fireEvent.change(within(lineForm()).getByRole("combobox", { name: "ライン" }), { target: { value: "j2:6" } });
    expect(within(lineForm()).getByRole("button", { name: "追加" })).toBeDisabled();
  });

  it("値が 1 つも無いライン（4 クラブのシーズンの 17 位）は無視され、3 本の数に入らない", async () => {
    const { container } = await open({ items: ITEM, lines: "j2:17:2025,j2:2,j2:2:2025" });
    expect(labels(container)).toEqual(["J2 自動昇格ライン", "J2 自動昇格ライン 2025"]);
    fireEvent.change(within(lineForm()).getByRole("combobox", { name: "ライン" }), { target: { value: "j2:6" } });
    expect(within(lineForm()).getByRole("button", { name: "追加" })).toBeEnabled();
  });

  it("データの無いシーズン・現行シーズンを指す lines は無視される", async () => {
    const { container } = await open({ items: ITEM, lines: "j2:2:2023,j2:2:2026-2027,j2:2:abc" });
    expect(labels(container)).toEqual([]);
  });

  it("平均と年ごとは重複として扱わず、同じ年ごとの重複は無視する", () => {
    expect(parseLines("j2:2,j2:2:2025,j2:2:2025").map(lineRefKey)).toEqual(["j2:2", "j2:2:2025"]);
  });
});
