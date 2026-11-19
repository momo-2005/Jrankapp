import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { SeasonTrends } from "@/components/SeasonTrends";
import { attackTrail } from "@/lib/attackTrail";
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

const region = () => screen.getByRole("region", { name: "過去の順位表" });
const rows = () => within(region()).getAllByRole("row").slice(1);
const cells = (row: HTMLElement) => within(row).getAllByRole("cell").map((td) => td.textContent);

// AC42：過去の順位表（旧名「年ごとの特徴」）
describe("AC42 過去の順位表", () => {
  it("見出しは「過去の順位表」で「年ごとの特徴」の文字は無く、そのクラブがいるシーズンだけが古い順に出る", () => {
    render(<SeasonTrends clubId="k" season="2025" trends={clubSeasonTrends(seasons(), "k")} />);
    expect(within(region()).getByRole("heading", { level: 2 }).textContent).toBe("過去の順位表");
    expect(document.body.textContent).not.toContain("年ごとの特徴");
    expect(rows().map((r) => cells(r)[0])).toEqual(["2024", "2025", "2026–27"]);
  });

  it("列は シーズン / カテゴリ / 順位 / 試合 / 勝 / 分 / 負 / 得失点差 / 勝ち点", () => {
    render(<SeasonTrends clubId="k" season="2025" trends={clubSeasonTrends(seasons(), "k")} />);
    expect(within(region()).getAllByRole("columnheader").map((th) => th.textContent)).toEqual([
      "シーズン",
      "カテゴリ",
      "順位",
      "試合",
      "勝",
      "分",
      "負",
      "得失点差",
      "勝ち点",
    ]);
  });

  it("2025 年に 38 試合 19勝19分0敗・57 得点 38 失点で 1 位なら「2025 / J1 / 1位 / 38 / 19 / 19 / 0 / +19 / 76」（computeStandings の行と同じ）", () => {
    const data = j1of2025();
    const row = computeStandings(data, lastPlayedRound(data)).find((r) => r.clubId === "k")!;
    expect(row).toMatchObject({ rank: 1, played: 38, won: 19, drawn: 19, lost: 0, goalDiff: 19, points: 76 });

    render(<SeasonTrends clubId="k" season="2026-2027" trends={clubSeasonTrends(seasons(), "k")} />);
    expect(cells(rows()[1])).toEqual(["2025", "J1", "1位", "38", "19", "19", "0", "+19", "76"]);
  });

  it("全試合が終わったシーズンの順位は「{順位}位」、現行シーズンは「{順位}位（第{L}節時点）」。得失点差は負なら - を付けて出す", () => {
    render(<SeasonTrends clubId="k" season="2025" trends={clubSeasonTrends(seasons(), "k")} />);
    // 2024 J2：k は 1分1敗（0-0・0-3）で 2 位
    expect(cells(rows()[0])).toEqual(["2024", "J2", "2位", "2", "0", "1", "1", "-3", "1"]);
    // 現行：k は 1勝1敗（3 点・得失点差 -1）、p も 1 勝（3 点・+2）→ k は 2 位
    expect(cells(rows()[2])[2]).toBe("2位（第2節時点）");
  });

  it("カテゴリは札（J1・J2 で別のクラス）、順位は四角（.past-rank）で出る", () => {
    render(<SeasonTrends clubId="k" season="2025" trends={clubSeasonTrends(seasons(), "k")} />);
    const [r2024, r2025] = rows();
    expect(r2024.querySelector(".category-tag")).toHaveClass("category-tag-j2");
    expect(r2025.querySelector(".category-tag")).toHaveClass("category-tag-j1");
    expect(r2025.querySelector(".past-rank")!.textContent).toBe("1位");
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

  it("表の下に見出し「攻撃と守備の推移」の散布図が出て、「平均得点・平均失点」の折れ線グラフは無い", () => {
    const trends = clubSeasonTrends(seasons(), "k");
    const { container } = render(
      <SeasonTrends clubId="k" season="2025" trends={trends} trail={attackTrail(trends, "2025")} />,
    );
    const figure = screen.getByRole("figure", { name: "攻撃と守備の推移" });
    expect(within(region()).getByRole("heading", { level: 3, name: "攻撃と守備の推移" })).toBeInTheDocument();
    expect(within(region()).getByRole("table").compareDocumentPosition(figure) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(screen.queryByText("平均得点・平均失点")).toBeNull();
    expect(container.querySelector(".trend-line")).toBeNull();
  });

  it("試合数 0 のシーズンは順位が「—」で点を打たず、サイトに 1 シーズンしかいないクラブでは表だけでグラフは出ない", () => {
    const only = [at("2026-2027", "j1", ["n", "o"], [match(1, "n", "o", [1, 0])])];
    const onlyTrends = clubSeasonTrends(only, "n");
    const { unmount } = render(
      <SeasonTrends clubId="n" season="2026-2027" trends={onlyTrends} trail={attackTrail(onlyTrends, "2026-2027")} />,
    );
    expect(rows()).toHaveLength(1);
    expect(screen.queryByRole("figure")).toBeNull();
    unmount();

    // 2 シーズンいても、片方が試合数 0 なら点は 1 つだけ → グラフは出ない
    const withEmpty = [...only, at("2025", "j1", ["n", "o"], [match(1, "n", "o")])];
    const emptyTrends = clubSeasonTrends(withEmpty, "n");
    render(<SeasonTrends clubId="n" season="2026-2027" trends={emptyTrends} trail={attackTrail(emptyTrends, "2026-2027")} />);
    expect(cells(rows()[0])).toEqual(["2025", "J1", "—", "0", "0", "0", "0", "0", "0"]);
    expect(screen.queryByRole("figure")).toBeNull();
  });
});
