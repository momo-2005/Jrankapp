import { render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ClubDetail } from "@/components/ClubDetail";
import { clubHistory } from "@/lib/headToHead";
import type { Match, SeasonData } from "@/lib/types";
import { club } from "./helpers";

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn() }) }));

const BADGE = "https://r2.thesportsdb.com/images/media/team/badge/bb.png";

const match = (id: string, round: number, home: string, away: string, kickoff: string, score: [number, number]): Match => ({
  matchId: id,
  round,
  kickoff,
  homeClubId: home,
  awayClubId: away,
  status: "finished",
  homeScore: score[0],
  awayScore: score[1],
});

/** aa（エンブレムなし）と bb（エンブレムあり）。shortName は "aa" / "bb" */
const at = (s: string, matches: Match[]): SeasonData => ({
  season: s,
  category: "j1",
  totalRounds: 38,
  updatedAt: `${s === "2026-2027" ? "2027" : s}-12-31T00:00:00.000Z`,
  clubs: [club("aa"), { ...club("bb"), badgeUrl: BADGE }],
  matches,
});

// AC33 の例：2024 J1 H aa 2–1 bb（勝）・2025 J1 A bb 0–0 aa（分）
const s2024 = at("2024", [match("x1", 5, "aa", "bb", "2024-04-01T10:00:00Z", [2, 1])]);
const s2025 = at("2025", [match("x2", 9, "bb", "aa", "2025-05-01T10:00:00Z", [0, 0])]);
// 負けの色も確かめる：2023 J1 H aa 0–3 bb（負）
const s2023 = at("2023", [match("x3", 7, "aa", "bb", "2023-06-01T10:00:00Z", [0, 3])]);

function renderAa() {
  render(<ClubDetail data={s2025} club={s2025.clubs[0]} history={clubHistory([s2023, s2024, s2025], "aa")} />);
  const section = screen.getByRole("region", { name: "対戦成績" });
  return within(section).getAllByRole("row").slice(1);
}

/** 試合の列：[ホームの略称, スコア, アウェイの略称] */
const matchCell = (tr: HTMLElement) => {
  const td = tr.querySelectorAll("td")[4];
  return [
    td.querySelector(".h2h-home")!.textContent,
    td.querySelector(".h2h-score")!.textContent,
    td.querySelector(".h2h-away")!.textContent,
  ];
};

// AC70：対戦成績の行の見た目
describe("AC70 対戦成績の行の見た目", () => {
  it("試合の列は、左にホーム・真ん中にホーム–アウェイのスコア・右にアウェイ（2025 の行が上）", () => {
    const [r2025, r2024] = renderAa();
    expect(matchCell(r2025)).toEqual(["bb", "0–0", "aa"]);
    expect(matchCell(r2024)).toEqual(["aa", "2–1", "bb"]);
  });

  it("H/A の札は H と A で別のクラス、スコアの札は自クラブから見た結果のクラスで、結果の文字も残る", () => {
    const [r2025, r2024, r2023] = renderAa();
    const ha = (tr: HTMLElement) => tr.querySelectorAll("td")[3].querySelector(".ha-tag")!;
    expect(ha(r2024)).toHaveClass("ha-home");
    expect(ha(r2024).textContent).toBe("H");
    expect(ha(r2025)).toHaveClass("ha-away");
    expect(ha(r2025).textContent).toBe("A");

    const score = (tr: HTMLElement) => tr.querySelector(".h2h-score")!;
    expect(score(r2024)).toHaveClass("score-win");
    expect(score(r2025)).toHaveClass("score-draw");
    expect(score(r2023)).toHaveClass("score-loss");

    const result = (tr: HTMLElement) => tr.querySelectorAll("td")[5].textContent;
    expect([result(r2025), result(r2024), result(r2023)]).toEqual(["分", "勝", "負"]);
  });

  it("エンブレムは badgeUrl のある bb が {badgeUrl}/tiny（alt=\"\"）、無い aa は色見本", () => {
    const [r2025] = renderAa();
    const home = r2025.querySelector(".h2h-home")!; // bb
    const away = r2025.querySelector(".h2h-away")!; // aa
    const img = home.querySelector("img")!;
    expect(img).toHaveAttribute("src", `${BADGE}/tiny`);
    expect(img).toHaveAttribute("alt", "");
    // ホームは「略称 → エンブレム」、アウェイは「エンブレム（色見本） → 略称」
    expect(home.lastElementChild).toBe(img);
    expect(away.querySelector("img")).toBeNull();
    expect(away.firstElementChild).toHaveClass("swatch");
  });

  it("見出しは シーズン / カテゴリ / 節 / H/A / 試合 / 結果", () => {
    render(<ClubDetail data={s2025} club={s2025.clubs[0]} history={clubHistory([s2024, s2025], "aa")} />);
    const section = screen.getByRole("region", { name: "対戦成績" });
    expect(within(section).getAllByRole("columnheader").map((th) => th.textContent)).toEqual([
      "シーズン",
      "カテゴリ",
      "節",
      "H/A",
      "試合",
      "結果",
    ]);
  });
});
