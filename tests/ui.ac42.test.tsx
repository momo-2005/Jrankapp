import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { SeasonTrends } from "@/components/SeasonTrends";
import { clubSeasonTrends } from "@/lib/seasonTrends";
import { computeStandings, lastPlayedRound } from "@/lib/standings";
import type { Category, Match, SeasonData } from "@/lib/types";
import { match, season } from "./helpers";

const at = (s: string, category: Category, clubIds: string[], matches: Match[]): SeasonData => ({
  ...season(clubIds, matches, category),
  season: s,
});

/** 2025 J1：k が o とホームで 2-1 を 19 回、アウェイで 1-1 を 19 回 → 38 試合 57 得点 38 失点 */
const j1of2025 = () =>
  at("2025", "j1", ["k", "o"], [
    ...Array.from({ length: 19 }, (_, i) => match(i + 1, "k", "o", [2, 1])),
    ...Array.from({ length: 19 }, (_, i) => match(i + 20, "o", "k", [1, 1])),
  ]);

/** 2024 J2（全試合終了）・2025 J1（全試合終了）・現行 J1（第 2 節まで。第 3 節は未実施）。k がいないシーズンも混ぜる */
function seasons(): SeasonData[] {
  return [
    at("2026-2027", "j1", ["k", "o", "p"], [match(1, "k", "o", [1, 0]), match(2, "p", "k", [2, 0]), match(3, "k", "p")]),
    at("2023", "j1", ["o", "p"], [match(1, "o", "p", [1, 0])]),
    j1of2025(),
    at("2024", "j2", ["k", "p"], [match(1, "k", "p", [0, 0]), match(2, "p", "k", [3, 0])]),
  ];
}

const rows = () =>
  within(screen.getByRole("region", { name: "年ごとの特徴" }))
    .getAllByRole("row")
    .slice(1);
const cells = (row: HTMLElement) => within(row).getAllByRole("cell").map((td) => td.textContent);

// AC42：年ごとの特徴
describe("AC42 年ごとの特徴", () => {
  it("そのクラブがいるシーズンだけが古い順に出る（2024・2025・2026–27）", () => {
    render(<SeasonTrends clubId="k" season="2025" trends={clubSeasonTrends(seasons(), "k")} />);
    expect(rows().map((r) => cells(r)[0])).toEqual(["2024", "2025", "2026–27"]);
  });

  it("2025 年に 38 試合で 57 得点・38 失点なら平均得点 1.50・平均失点 1.00、ホーム・アウェイは home/away の表の points ÷ played", () => {
    const data = j1of2025();
    const L = lastPlayedRound(data);
    const home = computeStandings(data, L, "home").find((r) => r.clubId === "k")!;
    const away = computeStandings(data, L, "away").find((r) => r.clubId === "k")!;
    expect([home.points / home.played, away.points / away.played]).toEqual([3, 1]);

    render(<SeasonTrends clubId="k" season="2026-2027" trends={clubSeasonTrends(seasons(), "k")} />);
    expect(cells(rows()[1])).toEqual(["2025", "J1", "38", "1.50", "1.00", "3.00", "1.00", "1位"]);
  });

  it("全試合が終わったシーズンの順位は「{順位}位」、現行シーズンは「{順位}位（第{L}節時点）」", () => {
    render(<SeasonTrends clubId="k" season="2025" trends={clubSeasonTrends(seasons(), "k")} />);
    // 2024 J2：k は 1分1敗で 2 位
    expect(cells(rows()[0]).at(-1)).toBe("2位");
    // 現行：k は 1勝1敗（3 点・得失点差 -1）、p も 1 勝（3 点・+2）→ k は 2 位
    expect(cells(rows()[2]).at(-1)).toBe("2位（第2節時点）");
  });

  it("いま見ているシーズンの行に aria-current=\"true\" が付き、ほかの行のシーズンはそのシーズンの画面 3 へのリンク", () => {
    render(<SeasonTrends clubId="k" season="2025" trends={clubSeasonTrends(seasons(), "k")} />);
    const [r2024, r2025, rNow] = rows();
    expect(r2025).toHaveAttribute("aria-current", "true");
    expect(within(r2025).queryByRole("link")).toBeNull();
    expect(r2024).not.toHaveAttribute("aria-current");
    expect(within(r2024).getByRole("link", { name: "2024" })).toHaveAttribute("href", "/seasons/2024/j2/clubs/k");
    expect(within(rNow).getByRole("link", { name: "2026–27" })).toHaveAttribute("href", "/j1/clubs/k");
  });

  it("表の上に「平均得点」「平均失点」の 2 本の折れ線が出る", () => {
    const { container } = render(<SeasonTrends clubId="k" season="2025" trends={clubSeasonTrends(seasons(), "k")} />);
    expect(screen.getByRole("figure", { name: "年ごとの平均得点・平均失点" })).toBeInTheDocument();
    expect(container.querySelectorAll(".trend-line")).toHaveLength(2);
    const legend = within(screen.getByRole("figure", { name: "年ごとの平均得点・平均失点" })).getAllByRole("listitem");
    expect(legend.map((li) => li.textContent)).toEqual(["平均得点", "平均失点"]);
  });

  it("試合数 0 のシーズンは「—」で点を打たず、サイトに 1 シーズンしかいないクラブでは表だけでグラフは出ない", () => {
    const only = [at("2026-2027", "j1", ["n", "o"], [match(1, "n", "o", [1, 0])])];
    const { unmount } = render(<SeasonTrends clubId="n" season="2026-2027" trends={clubSeasonTrends(only, "n")} />);
    expect(rows()).toHaveLength(1);
    expect(screen.queryByRole("figure")).toBeNull();
    unmount();

    // 2 シーズンいても、片方が試合数 0 なら点は 1 つだけ → グラフは出ない
    const withEmpty = [...only, at("2025", "j1", ["n", "o"], [match(1, "n", "o")])];
    render(<SeasonTrends clubId="n" season="2026-2027" trends={clubSeasonTrends(withEmpty, "n")} />);
    expect(cells(rows()[0])).toEqual(["2025", "J1", "0", "—", "—", "—", "—", "—"]);
    expect(screen.queryByRole("figure")).toBeNull();
  });
});
