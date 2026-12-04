import { render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { HomeView } from "@/components/HomeView";
import { FAVORITES_KEY } from "@/lib/favorites";
import { dayCupMatches, dayMatches, matchDates } from "@/lib/home";
import type { ClubEntry, CupData, CupMatch, Match, SeasonData } from "@/lib/types";
import { seasonFor } from "./uiFixture";

// AC130 日程・結果にカップ戦の試合（spec 4 章「トップページ `/`」の「カップ戦の試合」）

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn() }), usePathname: () => "/" }));

const DAY = "2026-11-20";

const cupMatch = (
  matchId: string,
  round: number,
  kickoff: string,
  home: string,
  away: string,
  status: CupMatch["status"],
  score: [number, number] | null = null,
  decidedBy: CupMatch["decidedBy"] = null,
): CupMatch => ({
  matchId,
  round,
  kickoff,
  homeTeamId: home,
  awayTeamId: away,
  status,
  homeScore: score ? score[0] : null,
  awayScore: score ? score[1] : null,
  decidedBy: status === "finished" ? (decidedBy ?? "regular") : null,
});

// J クラブ：a＝j1aa・b＝j1bb・d＝j1dd（現行の J1）、c＝nowhere（どの 2026–27 のカテゴリにもいない）、e＝j2aa（2025 年の J2）
const teams = [
  { teamId: "t-a", name: "A FC", clubId: "j1aa" },
  { teamId: "t-b", name: "B FC", clubId: "j1bb" },
  { teamId: "t-c", name: "C FC", clubId: "nowhere" },
  { teamId: "t-d", name: "D FC", clubId: "j1dd" },
  { teamId: "t-e", name: "E FC", clubId: "j2aa" },
  { teamId: "u-1", name: "Tokyo Univ" },
  { teamId: "u-2", name: "Osaka Univ" },
  { teamId: "f-1", name: "Al Hilal" },
];

const clubEntry = (clubId: string, name: string, category?: ClubEntry["category"]): ClubEntry => ({
  clubId,
  sourceTeamId: `src-${clubId}`,
  name,
  shortName: name.slice(0, 2),
  color: "#0F4FA8",
  ...(category ? { category } : {}),
});

const CLUBS = new Map(
  [
    clubEntry("j1aa", "J1AA クラブ", "j1"),
    clubEntry("j1bb", "J1BB クラブ", "j1"),
    clubEntry("j1dd", "J1DD クラブ", "j1"),
    clubEntry("nowhere", "ノーウェア FC"),
    clubEntry("j2aa", "J2AA クラブ", "j2"),
  ].map((c) => [c.clubId, c]),
);

const EMPERORS: CupData = {
  cup: "emperors",
  season: "2026",
  updatedAt: "2026-11-20T00:00:00.000Z",
  teams,
  matches: [
    cupMatch("e-a", 150, "2026-11-20T10:00:00Z", "t-a", "t-b", "finished", [2, 1], "extraTime"),
    cupMatch("e-c", 150, "2026-11-20T09:00:00Z", "t-c", "u-1", "scheduled"),
    cupMatch("e-univ", 32, "2026-11-20T05:00:00Z", "u-1", "u-2", "scheduled"),
    cupMatch("e-post", 150, "2026-11-20T06:00:00Z", "t-a", "t-d", "postponed"),
  ],
};

const ACLE: CupData = {
  cup: "acle",
  season: "2026-2027",
  updatedAt: "2026-11-20T00:00:00.000Z",
  teams,
  matches: [cupMatch("acle-d", 3, "2026-11-20T11:00:00Z", "t-d", "f-1", "scheduled")],
};

const EMPERORS_2025: CupData = {
  cup: "emperors",
  season: "2025",
  updatedAt: "2025-12-14T00:00:00.000Z",
  teams,
  matches: [cupMatch("e25", 125, "2025-12-13T04:00:00Z", "t-e", "u-1", "finished", [3, 0])],
};

const leagueMatch: Match = {
  matchId: "l-1",
  round: 10,
  kickoff: "2026-11-20T10:00:00Z",
  homeClubId: "j1cc",
  awayClubId: "j1aa",
  status: "scheduled",
  homeScore: null,
  awayScore: null,
};

function seasons(): SeasonData[] {
  const j1 = seasonFor("j1");
  const past: SeasonData = { ...seasonFor("j2"), season: "2025", matches: [] };
  return [{ ...j1, matches: [...j1.matches, leagueMatch] }, seasonFor("j2"), seasonFor("j3"), past];
}

const CUPS = [EMPERORS, ACLE, EMPERORS_2025];

function renderDay(day = DAY, data = seasons(), cups = CUPS) {
  render(
    <HomeView
      today={DAY}
      selected={day}
      rows={dayMatches(data, day)}
      cupRows={dayCupMatches(cups, data, CLUBS, day)}
      matchDates={matchDates(data)}
    />,
  );
  return screen.getByRole("region", { name: /の試合$/ });
}

const h3Names = (section: HTMLElement) =>
  within(section)
    .queryAllByRole("heading", { level: 3 })
    .map((h) => h.textContent);
const rowsUnder = (section: HTMLElement, label: string) => {
  const h3 = within(section).getByRole("heading", { level: 3, name: label });
  return Array.from(h3.parentElement!.querySelectorAll<HTMLElement>("li"));
};

beforeEach(() => window.localStorage.clear());
afterEach(() => window.localStorage.clear());

describe("AC130 日程・結果にカップ戦の試合", () => {
  it("小見出しは「J1」「天皇杯 準決勝」「ACLE リーグステージ 第3節」の順で、「天皇杯 3回戦」は無い", () => {
    const section = renderDay();
    expect(h3Names(section)).toEqual(["J1", "天皇杯 準決勝", "ACLE リーグステージ 第3節"]);
  });

  it("「天皇杯 準決勝」の下は c の試合 → a の試合（日時の列は 18:00・19:00）。大学どうし・延期の試合は出ない", () => {
    const section = renderDay();
    const rows = rowsUnder(section, "天皇杯 準決勝");
    expect(rows.map((li) => li.dataset.matchId)).toEqual(["e-c", "e-a"]);
    expect(rows[0].querySelector(".next-round-time")).toHaveTextContent(/^18:00$/);
    expect(rows[1].querySelector(".next-round-time")).toHaveTextContent(/^19:00$/);
    const ids = Array.from(section.querySelectorAll<HTMLElement>("li")).map((li) => li.dataset.matchId);
    expect(ids).not.toContain("e-univ");
    expect(ids).not.toContain("e-post");
  });

  it("a の試合は「2–1」と「延長」の札、c の試合は「vs」", () => {
    const section = renderDay();
    const [c, a] = rowsUnder(section, "天皇杯 準決勝");
    const score = a.querySelector(".round-score")!;
    expect(score.firstChild?.textContent).toBe("2–1");
    expect(score.querySelector(".cup-score-tag")).toHaveTextContent(/^延長$/);
    expect(c.querySelector(".round-score")).toHaveTextContent(/^vs$/);
    expect(c.querySelector(".cup-score-tag")).toBeNull();
  });

  it("「Tokyo Univ」はリンクでなく縦棒も無い。どの 2026–27 のカテゴリにもいない J クラブもリンクにしない", () => {
    const section = renderDay();
    const [c] = rowsUnder(section, "天皇杯 準決勝");
    expect(within(c).getByText("Tokyo Univ")).toBeInTheDocument();
    expect(within(c).queryByRole("link", { name: "Tokyo Univ" })).toBeNull();
    const univSide = c.querySelector<HTMLElement>('[data-club-id="u-1"]')!;
    expect(univSide.querySelector(".club-bar")).toBeNull();
    expect(within(c).getByText("ノーウェア FC")).toBeInTheDocument();
    expect(within(c).queryByRole("link", { name: "ノーウェア FC" })).toBeNull();
  });

  it("現行の J1 のクラブ a の名前は /j1/clubs/j1aa へのリンク", () => {
    const section = renderDay();
    const [, a] = rowsUnder(section, "天皇杯 準決勝");
    expect(within(a).getByRole("link", { name: "J1AA クラブ" })).toHaveAttribute("href", "/j1/clubs/j1aa");
  });

  it("天皇杯 2025 の 2025-12-13 の試合では、2025 年の J2 にいる e は /seasons/2025/j2/clubs/j2aa へのリンク", () => {
    const section = renderDay("2025-12-13");
    expect(h3Names(section)).toEqual(["天皇杯 準々決勝"]);
    const [row] = rowsUnder(section, "天皇杯 準々決勝");
    expect(within(row).getByRole("link", { name: "J2AA クラブ" })).toHaveAttribute("href", "/seasons/2025/j2/clubs/j2aa");
  });

  it("お気に入りが [d] のとき、「★ お気に入りクラブ」の下に d の試合が「ACLE 20:00」で出て、「ACLE リーグステージ 第3節」は無い", () => {
    window.localStorage.setItem(FAVORITES_KEY, JSON.stringify(["j1dd"]));
    const section = renderDay();
    expect(h3Names(section)).toEqual(["★ お気に入りクラブ", "J1", "天皇杯 準決勝"]);
    const favorites = rowsUnder(section, "★ お気に入りクラブ");
    expect(favorites.map((li) => li.dataset.matchId)).toEqual(["acle-d"]);
    expect(favorites[0].querySelector(".next-round-time")).toHaveTextContent(/^ACLE 20:00$/);
  });

  it("リーグ戦が無くカップ戦の試合だけがある日は「この日の試合はありません。」を出さない", () => {
    const section = renderDay("2025-12-13");
    expect(within(section).queryByText("この日の試合はありません。")).toBeNull();
    expect(section.querySelectorAll("li")).toHaveLength(1);
  });
});
