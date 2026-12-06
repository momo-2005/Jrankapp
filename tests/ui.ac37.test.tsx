import { render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { CategoryPageBody } from "@/components/CategoryPageBody";
import { resultsGrid } from "@/lib/results";
import type { SeasonData } from "@/lib/types";
import { FIXTURES, seasonFor } from "./uiFixture";

vi.mock("next/navigation", () => ({
  redirect: vi.fn(),
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  notFound: vi.fn(() => {
    throw new Error("NOT_FOUND");
  }),
}));

const PAST: Record<string, Partial<Record<string, SeasonData>>> = {
  "2025": { j2: { ...seasonFor("j2"), season: "2025" } },
};

vi.mock("@/lib/data", () => ({
  isCategory: (v: string) => v === "j1" || v === "j2" || v === "j3",
  getSeason: (c: "j1" | "j2" | "j3") => FIXTURES[c],
  getPastSeason: (s: string, c: string) => PAST[s]?.[c],
  // 散布図の「前季と比べる」（AC96）の前季のデータ
  getAnySeason: (s: string, c: string) => PAST[s]?.[c],
}));

const current = await import("@/app/[category]/results/page");
const past = await import("@/app/seasons/[season]/[category]/results/page");
const { default: nextConfig } = await import("@/next.config");

const params = <T extends object>(p: T) => ({ params: Promise.resolve(p) }) as never;

const table = () => screen.getByRole("table");
const rowHeads = () => within(table()).getAllByRole("rowheader").map((th) => th.textContent);
const colHeads = () =>
  within(table())
    .getAllByRole("columnheader")
    .map((th) => th.textContent);
/** 行 home・列 away のマス */
const cell = (home: string, away: string) =>
  table().querySelector(`tr[data-club-id="${home}"] td[data-away="${away}"]`) as HTMLElement | null;

// AC37：対戦表
describe("AC37 対戦表", () => {
  it("/j1/results は、行・列とも消化済みの最大節終了時点の順位順に全クラブが並ぶ", async () => {
    render(await current.default(params({ category: "j1" })));
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("J1 2026–27 対戦表");
    // 第 3 節終了時点：aa 7・bb 3・cc 2・dd 1
    expect(rowHeads()).toEqual(["1J1AA", "2J1BB", "3J1CC", "4J1DD"]);
    expect(colHeads()).toEqual(["J1AA", "J1BB", "J1CC", "J1DD"]);
    expect(within(table()).getAllByRole("columnheader")[0]).toHaveAccessibleName("J1AA クラブ");
  });

  it("finished のマスはスコアとホームから見た結果の色、読み上げ名は「第{節}節 {ホーム} {得点}–{得点} {アウェイ} {勝/分/負}」", async () => {
    render(await current.default(params({ category: "j1" })));
    // 第 1 節 aa 2-0 bb（ホームの勝ち）
    const win = within(cell("j1aa", "j1bb")!).getByRole("img", { name: "第1節 J1AA クラブ 2–0 J1BB クラブ 勝" });
    expect(win).toHaveTextContent("2–0");
    expect(win).toHaveClass("result-cell-win");
    // 第 1 節 cc 1-1 dd（分け）、第 2 節 dd 0-1 aa（ホームの負け）
    expect(within(cell("j1cc", "j1dd")!).getByRole("img")).toHaveClass("result-cell-draw");
    expect(within(cell("j1dd", "j1aa")!).getByRole("img", { name: "第2節 J1DD クラブ 0–1 J1AA クラブ 負" })).toHaveClass(
      "result-cell-loss",
    );
  });

  it("未実施・延期は「—」、同じ組み合わせが 2 試合以上ならキックオフ順に縦に並ぶ、対角線は斜線のマス、試合の無い組み合わせは空", async () => {
    render(await current.default(params({ category: "j1" })));
    // aa-bb は第 1 節（2-0）と第 4 節（未実施）の 2 試合
    const both = within(cell("j1aa", "j1bb")!).getAllByRole("img");
    expect(both.map((el) => el.textContent)).toEqual(["2–0", "—"]);
    expect(both[1]).toHaveAccessibleName("第4節 J1AA クラブ 対 J1BB クラブ 未実施");
    // bb-dd は延期
    expect(within(cell("j1bb", "j1dd")!).getByRole("img", { name: "第3節 J1BB クラブ 対 J1DD クラブ 延期" })).toHaveTextContent(
      "—",
    );
    // 対角線
    const self = table().querySelector('tr[data-club-id="j1aa"] td.results-self');
    expect(self).not.toBeNull();
    expect(self).toBeEmptyDOMElement();
    // cc-aa は試合なし
    expect(cell("j1cc", "j1aa")).toBeEmptyDOMElement();
  });

  it("行見出しのクラブ名は画面 3 へのリンク。「一覧へ戻る」は無く、推移グラフへはセクションタブで移る（AC135）", async () => {
    render(await current.default(params({ category: "j1" })));
    expect(within(table()).getByRole("link", { name: "J1CC クラブ" })).toHaveAttribute("href", "/j1/clubs/j1cc");
    expect(screen.queryByRole("link", { name: "一覧へ戻る" })).toBeNull();
    const tabs = screen.getByRole("navigation", { name: "表示する内容" });
    expect(within(tabs).getByRole("link", { name: "推移グラフ" })).toHaveAttribute("href", "/j1");
  });

  it("/seasons/2025/j2/results は 2025 年 J2 の表、/seasons/2020/j3/results は 404", async () => {
    render(await past.default(params({ season: "2025", category: "j2" })));
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("J2 2025 対戦表");
    expect(screen.queryByRole("link", { name: "一覧へ戻る" })).toBeNull();
    await expect(past.default(params({ season: "2020", category: "j3" }))).rejects.toThrow("NOT_FOUND");
    await expect(current.default(params({ category: "j4" }))).rejects.toThrow("NOT_FOUND");
    expect(past.dynamicParams).toBe(false);
    expect(current.dynamicParams).toBe(false);
    const generated = past.generateStaticParams();
    expect(generated).toContainEqual({ season: "2025", category: "j2" });
    expect(generated).not.toContainEqual({ season: "2020", category: "j3" });
  });

  it("/seasons/2026-2027/j1/results は /j1/results へリダイレクトされる", async () => {
    const redirects = await nextConfig.redirects!();
    const rule = redirects.find((r) => r.source === "/seasons/2026-2027/:path*");
    expect(rule?.destination).toBe("/:path*");
    // :path* が j1/results をそのまま受け渡すので /j1/results になる
    expect("/seasons/2026-2027/j1/results".replace(/^\/seasons\/2026-2027\//, "/")).toBe("/j1/results");
  });

  it("消化済みの試合が無ければ clubId の昇順に並ぶ", () => {
    const data = { ...FIXTURES.j1, matches: FIXTURES.j1.matches.filter((m) => m.status !== "finished") };
    data.clubs = [...data.clubs].reverse();
    expect(resultsGrid(data).clubs.map((c) => c.club.clubId)).toEqual(["j1aa", "j1bb", "j1cc", "j1dd"]);
  });

  it("画面 1 の見出しの近くには「対戦表」のリンクが無く、入口はセクションタブ（AC135）", () => {
    render(<CategoryPageBody data={PAST["2025"].j2!} />);
    const head = document.querySelector(".page-head") as HTMLElement;
    expect(within(head).queryByRole("link", { name: "対戦表" })).toBeNull();
    const tabs = screen.getByRole("navigation", { name: "表示する内容" });
    expect(within(tabs).getByRole("link", { name: "対戦表" })).toHaveAttribute("href", "/seasons/2025/j2/results");
  });
});
