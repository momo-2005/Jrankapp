import { describe, expect, it } from "vitest";
import { buildCupTeams, normalizeCupEvent, validateCup } from "@/lib/ingest/cup";
import type { TsdbEvent } from "@/lib/ingest/thesportsdb";
import type { ClubEntry, CupData, CupMatch } from "@/lib/types";

// AC106 カップ戦の正規化（spec 5.11-3・5.11-5）

const clubs: ClubEntry[] = [
  { clubId: "kashiwa", sourceTeamId: "137708", category: "j1", name: "柏レイソル", shortName: "柏", color: "#E3B500" },
];

function ev(
  id: string,
  status: string,
  score: [number, number] | null,
  round = "128",
  home = "137708",
  away = "999001",
): TsdbEvent {
  return {
    idEvent: id,
    intRound: round,
    strTimestamp: "2026-09-02T10:00:00",
    idHomeTeam: home,
    idAwayTeam: away,
    strHomeTeam: "Kashiwa Reysol",
    strAwayTeam: "Kyoto Sangyo University",
    intHomeScore: score ? String(score[0]) : null,
    intAwayScore: score ? String(score[1]) : null,
    strStatus: status,
    strPostponed: "no",
  };
}

const noWarn = () => {};

describe("AC106 カップ戦の正規化", () => {
  it("FT・AET・PEN・NS を状態と decidedBy に変換し、round は intRound のまま", () => {
    const events = [
      ev("1", "FT", [2, 1], "128"),
      ev("2", "AET", [1, 2], "0"),
      ev("3", "PEN", [0, 0], "16"),
      ev("4", "NS", null, "125"),
    ];
    const [ft, aet, pen, ns] = events.map((e) => normalizeCupEvent(e, noWarn));

    expect(ft).toMatchObject({ status: "finished", decidedBy: "regular", homeScore: 2, awayScore: 1, round: 128 });
    expect(aet).toMatchObject({ status: "finished", decidedBy: "extraTime", homeScore: 1, awayScore: 2, round: 0 });
    expect(pen).toMatchObject({ status: "finished", decidedBy: "penalties", homeScore: 0, awayScore: 0, round: 16 });
    expect(ns).toMatchObject({ status: "scheduled", decidedBy: null, homeScore: null, awayScore: null, round: 125 });
    // 日時は UTC として Z を付ける（5.1-2-3 と同じ）
    expect(ft.kickoff).toBe("2026-09-02T10:00:00Z");
  });

  it("clubs.json にあるチームには clubId を付け、無いチームも名前つきで残して失敗にしない", () => {
    const events = [ev("1", "FT", [2, 1])];
    const matches = events.map((e) => normalizeCupEvent(e, noWarn));
    const teams = buildCupTeams(matches, events, clubs);

    expect(teams).toEqual([
      { teamId: "137708", name: "Kashiwa Reysol", clubId: "kashiwa" },
      { teamId: "999001", name: "Kyoto Sangyo University" },
    ]);
    const data: CupData = { cup: "emperors", season: "2026", updatedAt: "", teams, matches };
    expect(validateCup(data)).toEqual([]);
  });

  it("同じ idTeam の名前が違うときは、キックオフの遅い試合の名前を使う", () => {
    const early = { ...ev("1", "FT", [1, 0]), strTimestamp: "2026-09-02T10:00:00", strAwayTeam: "Old Name" };
    const late = { ...ev("2", "FT", [1, 0]), strTimestamp: "2026-10-02T10:00:00", strAwayTeam: "New Name" };
    // 遅い試合を先に渡しても結果は同じ
    const events = [late, early];
    const matches = events.map((e) => normalizeCupEvent(e, noWarn));
    const away = buildCupTeams(matches, events, clubs).find((t) => t.teamId === "999001");
    expect(away?.name).toBe("New Name");
  });

  it("teams に無い teamId を持つ試合・finished なのにスコアが無い試合はバリデーションで失敗する", () => {
    const events = [ev("1", "FT", [2, 1])];
    const matches = events.map((e) => normalizeCupEvent(e, noWarn));
    const teams = buildCupTeams(matches, events, clubs);

    const unknownTeam: CupMatch = { ...matches[0], matchId: "2", awayTeamId: "555555" };
    expect(
      validateCup({ cup: "emperors", season: "2026", updatedAt: "", teams, matches: [...matches, unknownTeam] }),
    ).toEqual([expect.stringContaining("teams に無いチーム")]);

    const noScore = normalizeCupEvent(ev("3", "FT", null), noWarn);
    expect(noScore.homeScore).toBeNull();
    expect(
      validateCup({ cup: "emperors", season: "2026", updatedAt: "", teams, matches: [noScore] }),
    ).toEqual([expect.stringContaining("finished なのにスコアがありません")]);
  });
});
