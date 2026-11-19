import { render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { HomeView } from "@/components/HomeView";
import { homeClubSummaries } from "@/lib/home";
import type { Match, SeasonData } from "@/lib/types";
import { seasonFor } from "./uiFixture";

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn() }), usePathname: () => "/" }));

/** 2026-11-20 19:30（JST） */
const NOW = new Date("2026-11-20T10:30:00Z");

const match = (
  matchId: string,
  kickoff: string,
  home: string,
  away: string,
  status: Match["status"],
  score: [number, number] | null = null,
): Match => ({
  matchId,
  round: 10,
  kickoff,
  homeClubId: home,
  awayClubId: away,
  status,
  homeScore: score ? score[0] : null,
  awayScore: score ? score[1] : null,
});

const withMatches = (data: SeasonData, matches: Match[]): SeasonData => ({ ...data, matches: [...data.matches, ...matches] });

function seasons(): SeasonData[] {
  return [
    withMatches(seasonFor("j1"), [
      // 同じキックオフ：ホームの clubId 順（j1aa → j1bb）に並ぶ
      match("t-b", "2026-11-20T10:00:00Z", "j1bb", "j1cc", "finished", [2, 1]),
      match("t-a", "2026-11-20T10:00:00Z", "j1aa", "j1dd", "scheduled"),
      match("t-post", "2026-11-20T05:00:00Z", "j1cc", "j1aa", "postponed"),
      match("t-tomorrow", "2026-11-21T05:00:00Z", "j1dd", "j1bb", "scheduled"),
    ]),
    seasonFor("j2"),
    withMatches(seasonFor("j3"), [match("t-j3", "2026-11-20T05:00:00Z", "j3aa", "j3bb", "scheduled")]),
  ];
}

function renderHome(data: SeasonData[], now = NOW) {
  render(<HomeView now={now} seasons={data} summaries={homeClubSummaries(data)} />);
  return screen.getByRole("region", { name: /^今日の試合/ });
}

const rowsUnder = (section: HTMLElement, label: string) => {
  const h3 = within(section).getByRole("heading", { level: 3, name: label });
  return Array.from(h3.parentElement!.querySelectorAll<HTMLElement>("li"));
};

// AC90：ホームページの今日の試合
describe("AC90 ホームページの今日の試合", () => {
  it("見出しが「今日の試合（11/20(金)）」で、J1 に 2 行・J3 に 1 行、J2 の小見出しは無い", () => {
    const section = renderHome(seasons());
    expect(within(section).getByRole("heading", { level: 2 })).toHaveTextContent("今日の試合（11/20(金)）");
    expect(within(section).getAllByRole("heading", { level: 3 }).map((h) => h.textContent)).toEqual(["J1", "J3"]);
    expect(rowsUnder(section, "J1").map((li) => li.dataset.matchId)).toEqual(["t-a", "t-b"]);
    expect(rowsUnder(section, "J3").map((li) => li.dataset.matchId)).toEqual(["t-j3"]);
  });

  it("finished の行は「2–1」、scheduled の行は「vs」、日時の列は「19:00」", () => {
    const section = renderHome(seasons());
    const [a, b] = rowsUnder(section, "J1");
    expect(a.querySelector(".next-round-time")).toHaveTextContent(/^19:00$/);
    expect(a.querySelector(".round-score")).toHaveTextContent(/^vs$/);
    expect(b.querySelector(".round-score")).toHaveTextContent(/^2–1$/);
  });

  it("延期・翌日の試合は出ない", () => {
    const section = renderHome(seasons());
    const ids = Array.from(section.querySelectorAll<HTMLElement>("li")).map((li) => li.dataset.matchId);
    expect(ids).not.toContain("t-post");
    expect(ids).not.toContain("t-tomorrow");
  });

  it("クラブ名は /{category}/clubs/{clubId} へのリンク", () => {
    const section = renderHome(seasons());
    const [a] = rowsUnder(section, "J1");
    expect(within(a).getByRole("link", { name: "J1AA クラブ" })).toHaveAttribute("href", "/j1/clubs/j1aa");
    expect(within(a).getByRole("link", { name: "J1DD クラブ" })).toHaveAttribute("href", "/j1/clubs/j1dd");
    const [j3] = rowsUnder(section, "J3");
    expect(within(j3).getByRole("link", { name: "J3AA クラブ" })).toHaveAttribute("href", "/j3/clubs/j3aa");
  });

  it("どのカテゴリにも今日の試合が無いときは「今日の試合はありません。」だけが出る", () => {
    const section = renderHome(["j1", "j2", "j3"].map((c) => seasonFor(c as "j1")));
    expect(within(section).getByText("今日の試合はありません。")).toBeInTheDocument();
    expect(within(section).queryAllByRole("heading", { level: 3 })).toHaveLength(0);
    expect(section.querySelectorAll("li")).toHaveLength(0);
  });

  it("JST の日付で判定する（11/19 15:00Z〜は今日に入り、11/20 15:00Z〜は入らない）", () => {
    const data = [
      withMatches(seasonFor("j1"), [
        match("edge-in", "2026-11-19T15:00:00Z", "j1aa", "j1bb", "scheduled"),
        match("edge-before", "2026-11-19T14:59:00Z", "j1cc", "j1dd", "scheduled"),
        match("edge-out", "2026-11-20T15:00:00Z", "j1bb", "j1aa", "scheduled"),
      ]),
      seasonFor("j2"),
      seasonFor("j3"),
    ];
    const section = renderHome(data);
    expect(rowsUnder(section, "J1").map((li) => li.dataset.matchId)).toEqual(["edge-in"]);
    expect(rowsUnder(section, "J1")[0].querySelector(".next-round-time")).toHaveTextContent(/^00:00$/);
  });
});
