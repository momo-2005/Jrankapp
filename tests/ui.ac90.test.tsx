import { readFileSync } from "node:fs";
import path from "node:path";
import { render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { HomeView } from "@/components/HomeView";
import { FAVORITES_KEY } from "@/lib/favorites";
import { dayMatches, matchDates } from "@/lib/home";
import type { Match, SeasonData } from "@/lib/types";
import { seasonFor } from "./uiFixture";

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn() }), usePathname: () => "/" }));

const DAY = "2026-11-20";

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

function renderDay(data: SeasonData[], day = DAY) {
  render(<HomeView today={DAY} selected={day} rows={dayMatches(data, day)} matchDates={matchDates(data)} />);
  return screen.getByRole("region", { name: /の試合$/ });
}

const rowsUnder = (section: HTMLElement, label: string) => {
  const h3 = within(section).getByRole("heading", { level: 3, name: label });
  return Array.from(h3.parentElement!.querySelectorAll<HTMLElement>("li"));
};
const h3Names = (section: HTMLElement) =>
  within(section)
    .queryAllByRole("heading", { level: 3 })
    .map((h) => h.textContent);

beforeEach(() => window.localStorage.clear());
afterEach(() => window.localStorage.clear());

// AC90：選んだ日の試合とお気に入りの試合
describe("AC90 選んだ日の試合とお気に入りの試合", () => {
  it("お気に入りが無ければ J1 に 2 行・J3 に 1 行で、J2 と「★ お気に入りクラブ」の小見出しは無い", () => {
    const section = renderDay(seasons());
    expect(within(section).getByRole("heading", { level: 2 })).toHaveTextContent("11/20(金)の試合");
    expect(h3Names(section)).toEqual(["J1", "J3"]);
    expect(rowsUnder(section, "J1").map((li) => li.dataset.matchId)).toEqual(["t-a", "t-b"]);
    expect(rowsUnder(section, "J3").map((li) => li.dataset.matchId)).toEqual(["t-j3"]);
  });

  it("finished の行は「2–1」、scheduled の行は「vs」、日時の列は「19:00」", () => {
    const section = renderDay(seasons());
    const [a, b] = rowsUnder(section, "J1");
    expect(a.querySelector(".next-round-time")).toHaveTextContent(/^19:00$/);
    expect(a.querySelector(".round-score")).toHaveTextContent(/^vs$/);
    expect(b.querySelector(".round-score")).toHaveTextContent(/^2–1$/);
  });

  it("延期・翌日の試合は出ない", () => {
    const section = renderDay(seasons());
    const ids = Array.from(section.querySelectorAll<HTMLElement>("li")).map((li) => li.dataset.matchId);
    expect(ids).not.toContain("t-post");
    expect(ids).not.toContain("t-tomorrow");
  });

  it("クラブ名は /{category}/clubs/{clubId} へのリンク", () => {
    const section = renderDay(seasons());
    const [a] = rowsUnder(section, "J1");
    expect(within(a).getByRole("link", { name: "J1AA クラブ" })).toHaveAttribute("href", "/j1/clubs/j1aa");
    expect(within(a).getByRole("link", { name: "J1DD クラブ" })).toHaveAttribute("href", "/j1/clubs/j1dd");
    const [j3] = rowsUnder(section, "J3");
    expect(within(j3).getByRole("link", { name: "J3AA クラブ" })).toHaveAttribute("href", "/j3/clubs/j3aa");
  });

  it("お気に入りが j1bb・j3bb のとき、一番上にその 2 試合が J3 → J1 の順に出て、下には重ねて出ない", () => {
    window.localStorage.setItem(FAVORITES_KEY, JSON.stringify(["j1bb", "j3bb"]));
    const section = renderDay(seasons());
    expect(h3Names(section)).toEqual(["★ お気に入りクラブ", "J1"]);
    const favorites = rowsUnder(section, "★ お気に入りクラブ");
    expect(favorites.map((li) => li.dataset.matchId)).toEqual(["t-j3", "t-b"]);
    expect(favorites[0].querySelector(".next-round-time")).toHaveTextContent(/^J3 14:00$/);
    expect(favorites[1].querySelector(".next-round-time")).toHaveTextContent(/^J1 19:00$/);
    expect(rowsUnder(section, "J1").map((li) => li.dataset.matchId)).toEqual(["t-a"]);
  });

  it("過去シーズン（2025 年の J2）の試合のクラブ名は /seasons/2025/j2/clubs/{clubId} へのリンク", () => {
    const past: SeasonData = {
      ...seasonFor("j2"),
      season: "2025",
      matches: [match("p-1", "2025-05-03T05:00:00Z", "j2aa", "j2bb", "finished", [1, 0])],
    };
    const section = renderDay([...seasons(), past], "2025-05-03");
    const [row] = rowsUnder(section, "J2");
    expect(within(row).getByRole("link", { name: "J2AA クラブ" })).toHaveAttribute("href", "/seasons/2025/j2/clubs/j2aa");
    expect(row.querySelector(".round-score")).toHaveTextContent("1–0");
  });

  it("その日の試合が無いときは「この日の試合はありません。」だけが出る", () => {
    const section = renderDay(seasons(), "2026-11-22");
    expect(within(section).getByText("この日の試合はありません。")).toBeInTheDocument();
    expect(h3Names(section)).toHaveLength(0);
    expect(section.querySelectorAll("li")).toHaveLength(0);
  });

  it("JST の日付で判定する（11/19 15:00Z〜はその日に入り、11/20 15:00Z〜は入らない）", () => {
    const data = [
      withMatches(seasonFor("j1"), [
        match("edge-in", "2026-11-19T15:00:00Z", "j1aa", "j1bb", "scheduled"),
        match("edge-before", "2026-11-19T14:59:00Z", "j1cc", "j1dd", "scheduled"),
        match("edge-out", "2026-11-20T15:00:00Z", "j1bb", "j1aa", "scheduled"),
      ]),
      seasonFor("j2"),
      seasonFor("j3"),
    ];
    const section = renderDay(data);
    expect(rowsUnder(section, "J1").map((li) => li.dataset.matchId)).toEqual(["edge-in"]);
    expect(rowsUnder(section, "J1")[0].querySelector(".next-round-time")).toHaveTextContent(/^00:00$/);
  });

  it("小見出し（.home-day-group h3）は 1.125rem・太字（700）・--ink", () => {
    const css = readFileSync(path.join(process.cwd(), "app/globals.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
    const rule = [...css.matchAll(/([^{}]+)\{([^}]*)\}/g)]
      .filter((m) => m[1].trim() === ".home-day-group h3")
      .map((m) => m[2])
      .join("\n");
    expect(rule).toMatch(/font-size:\s*1\.125rem;/);
    expect(rule).toMatch(/font-weight:\s*700;/);
    expect(rule).toMatch(/color:\s*var\(--ink\);/);
  });
});
