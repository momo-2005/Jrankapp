import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ClubDetail } from "@/components/ClubDetail";
import { clubHistory, headToHead } from "@/lib/headToHead";
import { computeStandings } from "@/lib/standings";
import type { Club, Match, SeasonData } from "@/lib/types";
import { seasonFor } from "./uiFixture";

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn() }) }));

const match = (
  id: string,
  round: number,
  home: string,
  away: string,
  kickoff: string,
  score: [number, number] | null,
): Match => ({
  matchId: id,
  round,
  kickoff,
  homeClubId: home,
  awayClubId: away,
  status: score ? "finished" : "scheduled",
  homeScore: score?.[0] ?? null,
  awayScore: score?.[1] ?? null,
});

/** 今季（uiFixture の j1）に、一度も当たっていない ee を足し、updatedAt を第 4 節（aa-bb 8/28）の前にしたもの */
function current(): SeasonData {
  const base = seasonFor("j1");
  const ee: Club = { ...base.clubs[0], clubId: "j1ee", name: "J1EE クラブ", shortName: "J1EE" };
  return { ...base, updatedAt: "2026-08-22T00:00:00.000Z", clubs: [...base.clubs, ee] };
}

const past = (season: string, matches: Match[]): SeasonData => ({
  ...seasonFor("j1"),
  season,
  updatedAt: `${season}-12-31T00:00:00.000Z`,
  matches,
});

// 2024 J1：H aa 2–1 bb（勝）/ 2025 J1：A bb 0–0 aa（分）。2025 の未実施の試合は数えない
const s2024 = past("2024", [match("x1", 5, "j1aa", "j1bb", "2024-04-01T10:00:00Z", [2, 1])]);
const s2025 = past("2025", [
  match("x1", 9, "j1bb", "j1aa", "2025-05-01T10:00:00Z", [0, 0]),
  match("x2", 30, "j1aa", "j1bb", "2025-10-01T10:00:00Z", null),
]);

const section = () => screen.getByRole("region", { name: "対戦成績" });
const picker = () => within(section()).getByRole("combobox", { name: "相手" });
/** 試合一覧：[シーズン, カテゴリ, 節, H/A, スコア（試合の列の、ホーム–アウェイの順。AC70）, 結果] */
const rows = () =>
  within(section())
    .getAllByRole("row")
    .slice(1)
    .map((tr) =>
      [...tr.querySelectorAll("td")].map((td, i) => (i === 4 ? td.querySelector(".h2h-score")!.textContent : td.textContent)),
    );

// AC33：対戦成績
describe("AC33 対戦成績", () => {
  it("2024 J1 で H 2–1 勝・2025 J1 で A 0–0 分 なら「通算 2試合 1勝1分0敗 2得点 1失点」で、2025 の行が上", () => {
    const result = headToHead(clubHistory([s2024, s2025], "j1aa"), "j1bb");
    expect(result).toMatchObject({ played: 2, won: 1, drawn: 1, lost: 0, goalsFor: 2, goalsAgainst: 1 });
    expect(result.matches.map((m) => [m.season, m.isHome, m.goalsFor, m.goalsAgainst])).toEqual([
      ["2025", false, 0, 0],
      ["2024", true, 2, 1],
    ]);
  });

  it("相手の候補は自クラブ以外を順位順に並べ、初期値は「次の試合」の相手。一覧は全シーズンの試合が新しい順", () => {
    const data = current();
    const history = clubHistory([data, s2024, s2025], "j1aa");
    render(<ClubDetail data={data} club={data.clubs[0]} history={history} />);

    const expectedOrder = computeStandings(data, 3)
      .filter((r) => r.clubId !== "j1aa")
      .map((r) => data.clubs.find((c) => c.clubId === r.clubId)!.name);
    expect(within(picker()).getAllByRole("option").map((o) => o.textContent)).toEqual(expectedOrder);
    // 次の試合は第 4 節 H J1BB
    expect(picker()).toHaveValue("j1bb");

    // 今季の第 1 節 H 2–0 も入る
    expect(within(section()).getByText("通算 3試合 2勝1分0敗 4得点 1失点")).toBeInTheDocument();
    expect(rows()).toEqual([
      ["2026–27", "J1", "1", "H", "2–0", "勝"],
      ["2025", "J1", "9", "A", "0–0", "分"],
      ["2024", "J1", "5", "H", "2–1", "勝"],
    ]);
  });

  it("次の試合が無ければ、候補の先頭が初期値", () => {
    const data = { ...current(), updatedAt: "2027-01-01T00:00:00.000Z" };
    render(<ClubDetail data={data} club={data.clubs[0]} history={clubHistory([data], "j1aa")} />);
    const first = computeStandings(data, 3).find((r) => r.clubId !== "j1aa")!.clubId;
    expect(picker()).toHaveValue(first);
  });

  it("相手を選ぶとその相手の通算と一覧に変わり、URL は変わらない", () => {
    window.history.replaceState(null, "", "/j1/clubs/j1aa");
    const data = current();
    render(<ClubDetail data={data} club={data.clubs[0]} history={clubHistory([data, s2024, s2025], "j1aa")} />);
    fireEvent.change(picker(), { target: { value: "j1dd" } });
    // 今季の第 2 節 A dd 0–1 aa（勝）だけ。スコアはホーム–アウェイの順（AC70）なので 0–1
    expect(within(section()).getByText("通算 1試合 1勝0分0敗 1得点 0失点")).toBeInTheDocument();
    expect(rows()).toEqual([["2026–27", "J1", "2", "A", "0–1", "勝"]]);
    expect(window.location.pathname + window.location.search).toBe("/j1/clubs/j1aa");
  });

  it("一度も当たっていない相手では「対戦記録がありません」", () => {
    const data = current();
    render(<ClubDetail data={data} club={data.clubs[0]} history={clubHistory([data, s2024, s2025], "j1aa")} />);
    fireEvent.change(picker(), { target: { value: "j1ee" } });
    expect(within(section()).getByText("対戦記録がありません")).toBeInTheDocument();
    expect(within(section()).queryByRole("table")).not.toBeInTheDocument();
  });

  it("過去シーズンの画面 3 でも、現行シーズンを含む全シーズンが対象", () => {
    const now = current();
    render(<ClubDetail data={s2025} club={s2025.clubs[0]} history={clubHistory([now, s2024, s2025], "j1aa")} />);
    fireEvent.change(picker(), { target: { value: "j1bb" } });
    expect(rows().map((r) => r[0])).toEqual(["2026–27", "2025", "2024"]);
  });
});
