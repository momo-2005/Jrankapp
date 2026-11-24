import { render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ClubPageBody } from "@/components/ClubPageBody";
import { clubCupRows, cupSeasonsForLeague } from "@/lib/cupView";
import type { ClubEntry, CupData, CupMatch } from "@/lib/types";
import { FIXTURES, seasonFor } from "./uiFixture";

// AC112 クラブ詳細のカップ戦（spec 4 章 画面 3「カップ戦」）

vi.mock("next/navigation", () => ({
  notFound: vi.fn(() => {
    throw new Error("NOT_FOUND");
  }),
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));

const clubRowsSpy = vi.fn((_season: string, _clubId: string, _all: unknown) => [] as unknown[]);
vi.mock("@/lib/cupData", () => ({
  clubCupRowsFor: (season: string, clubId: string, all: unknown) => clubRowsSpy(season, clubId, all),
}));
vi.mock("@/lib/data", () => ({
  isCategory: (v: string) => v === "j1" || v === "j2" || v === "j3",
  getSeason: (c: "j1" | "j2" | "j3") => FIXTURES[c],
  getAllSeasons: () => Object.values(FIXTURES),
  findClub: (d: { clubs: { clubId: string }[] }, id: string) => d.clubs.find((c) => c.clubId === id),
}));

const KASHIWA = "137708";
const m = (
  id: string,
  kickoff: string,
  home: string,
  away: string,
  status: "FT" | "AET" | "PEN" | "NS" | "PST",
  score: [number, number] | null,
  round = 16,
): CupMatch => ({
  matchId: id,
  round,
  kickoff,
  homeTeamId: home,
  awayTeamId: away,
  status: status === "NS" ? "scheduled" : status === "PST" ? "postponed" : "finished",
  homeScore: score ? score[0] : null,
  awayScore: score ? score[1] : null,
  decidedBy:
    status === "NS" || status === "PST" ? null : status === "AET" ? "extraTime" : status === "PEN" ? "penalties" : "regular",
});

const teams = [
  { teamId: KASHIWA, name: "Kashiwa Reysol", clubId: "kashiwa" },
  { teamId: "137705", name: "Gamba Osaka", clubId: "gamba-osaka" },
  { teamId: "137716", name: "Urawa Red Diamonds", clubId: "urawa" },
  { teamId: "900001", name: "Al Hilal" },
];

const LEVAIN: CupData = {
  cup: "levain",
  season: "2026-2027",
  updatedAt: "2026-11-20T00:00:00.000Z",
  teams,
  matches: [
    // ホームで 5–4（延長）
    m("L1", "2026-10-03T10:00:00Z", KASHIWA, "137705", "AET", [5, 4], 16),
    // 柏が出ない試合は対象外
    m("L2", "2026-10-03T11:00:00Z", "137716", "137705", "FT", [1, 0], 16),
  ],
};
const EMPERORS: CupData = {
  cup: "emperors",
  season: "2026",
  updatedAt: "2026-11-20T00:00:00.000Z",
  teams,
  matches: [
    // アウェイで 1–1 のち PK
    m("E1", "2026-09-23T10:00:00Z", "137716", KASHIWA, "PEN", [1, 1], 32),
    // アウェイで 0–2（ホーム 2・柏 0）
    m("E2", "2026-08-19T10:00:00Z", "137705", KASHIWA, "FT", [2, 0], 1),
  ],
};
const ACLE: CupData = {
  cup: "acle",
  season: "2026-2027",
  updatedAt: "2026-11-20T00:00:00.000Z",
  teams,
  matches: [m("A1", "2026-12-01T10:00:00Z", KASHIWA, "900001", "NS", null, 5)],
};

const CLUBS: ClubEntry[] = [
  { clubId: "kashiwa", sourceTeamId: KASHIWA, category: "j1", name: "柏レイソル", shortName: "柏", color: "#E3B500" },
  { clubId: "gamba-osaka", sourceTeamId: "137705", category: "j1", name: "ガンバ大阪", shortName: "G大阪", color: "#0F4FA8" },
  { clubId: "urawa", sourceTeamId: "137716", category: "j1", name: "浦和レッズ", shortName: "浦和", color: "#E6002D" },
];
const clubsById = new Map(CLUBS.map((c) => [c.clubId, c]));
// 同じリーグのシーズンにいるクラブ（浦和は今季の J リーグにいないことにする）
const leagueClubs = new Map([
  ["kashiwa", "/j1/clubs/kashiwa"],
  ["gamba-osaka", "/j1/clubs/gamba-osaka"],
]);

const rows = () => clubCupRows([EMPERORS, LEVAIN, ACLE], "kashiwa", clubsById, leagueClubs);

describe("AC112 クラブ詳細のカップ戦", () => {
  it("リーグのシーズンに対応するカップ戦のシーズン：2026-2027 と 2025", () => {
    expect(cupSeasonsForLeague("2026-2027")).toEqual([
      { cup: "emperors", season: "2026" },
      { cup: "levain", season: "2026-2027" },
      { cup: "acle", season: "2026-2027" },
      { cup: "acl2", season: "2026-2027" },
    ]);
    expect(cupSeasonsForLeague("2025")).toEqual([
      { cup: "emperors", season: "2025" },
      // ルヴァン 2025 は対象外（データ元の上限で途中までしか取れない）
      { cup: "acle", season: "2025-2026" },
      { cup: "acl2", season: "2025-2026" },
    ]);
    // ACLE・ACL2 が無い年・天皇杯のデータが無い年
    expect(cupSeasonsForLeague("2022")).toEqual([{ cup: "levain", season: "2022" }]);
  });

  it("柏の試合だけが、キックオフの早い順に並ぶ", () => {
    expect(rows().map((r) => r.matchId)).toEqual(["E2", "E1", "L1", "A1"]);
  });

  it("ホーム 5–4（AET）は「5–4」「延長」・勝、アウェイ 1–1（PEN）は PK、アウェイ 0–2 は「0–2」・負、未実施は「—」", () => {
    const byId = new Map(rows().map((r) => [r.matchId, r]));
    expect(byId.get("L1")).toMatchObject({ isHome: true, scoreText: "5–4", tag: "延長", result: "win" });
    expect(byId.get("E1")).toMatchObject({ isHome: false, scoreText: "1–1", tag: "PK", result: "pk" });
    expect(byId.get("E2")).toMatchObject({ isHome: false, scoreText: "0–2", tag: null, result: "loss" });
    expect(byId.get("A1")).toMatchObject({ isHome: true, scoreText: "—", tag: null, result: "none" });
  });

  it("大会の名前は /cups/{cupId}、ラウンドの名前、相手は同じリーグのシーズンに画面 3 があるときだけリンク", () => {
    const byId = new Map(rows().map((r) => [r.matchId, r]));
    expect(byId.get("L1")).toMatchObject({ cupLabel: "ルヴァンカップ", cupHref: "/cups/levain", roundLabel: "ラウンド16" });
    expect(byId.get("E2")).toMatchObject({ cupLabel: "天皇杯", cupHref: "/cups/emperors", roundLabel: "1回戦" });
    expect(byId.get("E2")!.opponent).toEqual({ name: "ガンバ大阪", href: "/j1/clubs/gamba-osaka" });
    // 浦和は J クラブだが、同じリーグのシーズンにいない → リンクにしない
    expect(byId.get("E1")!.opponent).toEqual({ name: "浦和レッズ", href: null });
    // J クラブ以外は英語名のまま
    expect(byId.get("A1")!.opponent).toEqual({ name: "Al Hilal", href: null });
  });

  it("欄の見た目：見出し「カップ戦」・各行の列・結果の文字", () => {
    const data = seasonFor("j1");
    const club = data.clubs[0];
    render(<ClubPageBody data={data} club={club} cupRows={rows()} />);

    const section = screen.getByRole("region", { name: "カップ戦" });
    const trs = within(section).getAllByRole("row").slice(1);
    const cells = (i: number) => [...trs[i].querySelectorAll("td")].map((td) => td.textContent);
    expect(trs).toHaveLength(4);
    // [日時, 大会, ラウンド, H/A, 対戦相手, スコア, 結果]
    expect(cells(0).slice(1)).toEqual(["天皇杯", "1回戦", "A", "ガンバ大阪", "0–2", "負"]);
    expect(cells(1).slice(1)).toEqual(["天皇杯", "3回戦", "A", "浦和レッズ", "1–1PK", "PK"]);
    expect(cells(2).slice(1)).toEqual(["ルヴァンカップ", "ラウンド16", "H", "ガンバ大阪", "5–4延長", "勝"]);
    expect(cells(3).slice(1)).toEqual(["ACLE", "リーグステージ 第5節", "H", "Al Hilal", "—", "未実施"]);
    expect(within(trs[2]).getByRole("link", { name: "ルヴァンカップ" })).toHaveAttribute("href", "/cups/levain");
    expect(trs[3]).toHaveClass("row-pending");
  });

  it("カップ戦の試合が 0 件なら欄も見出しも出ず、カップ戦を足しても要約・節ごとの一覧は変わらない", () => {
    const data = seasonFor("j1");
    const club = data.clubs[0];
    const { container, unmount } = render(<ClubPageBody data={data} club={club} cupRows={[]} />);
    expect(screen.queryByRole("region", { name: "カップ戦" })).toBeNull();
    expect(screen.queryByRole("heading", { name: "カップ戦" })).toBeNull();
    const summary = container.querySelector(".club-summary")!.textContent;
    const matchList = container.querySelector(".club-matches")!.textContent;
    unmount();

    const withCups = render(<ClubPageBody data={data} club={club} cupRows={rows()} />);
    expect(withCups.container.querySelector(".club-summary")!.textContent).toBe(summary);
    expect(withCups.container.querySelector(".club-matches")!.textContent).toBe(matchList);
  });

  it("クラブ詳細のページは、見ているリーグのシーズンとクラブでカップ戦の行を作る", async () => {
    const { default: ClubPage } = await import("@/app/[category]/clubs/[clubId]/page");
    const clubId = FIXTURES.j1.clubs[0].clubId;
    render(await ClubPage({ params: Promise.resolve({ category: "j1", clubId }) } as never));
    expect(clubRowsSpy).toHaveBeenCalledWith("2026-2027", clubId, expect.any(Array));
  });
});
