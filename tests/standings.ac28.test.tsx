import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CategoryView } from "@/components/CategoryView";
import { standingsCsv } from "@/lib/csv";
import { computeProgress, computeStandings } from "@/lib/standings";
import type { Club, Match, SeasonData } from "@/lib/types";

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn() }) }));

const club = (id: string, color: string): Club => ({
  clubId: id,
  sourceTeamId: `src-${id}`,
  category: "j2",
  name: `${id.toUpperCase()} クラブ`,
  shortName: id.toUpperCase(),
  color,
});

const played = (round: number, home: string, away: string, h: number, a: number, day = round): Match => ({
  matchId: `m${round}`,
  round,
  kickoff: `2026-08-${String(day).padStart(2, "0")}T10:00:00Z`,
  homeClubId: home,
  awayClubId: away,
  status: "finished",
  homeScore: h,
  awayScore: a,
});

/**
 * aa の 7 試合：勝・勝・負・分・勝・負・負（H は aa がホーム）
 *   第1節 H aa 2-0 bb / 第2節 A cc 0-1 aa / 第3節 H aa 0-1 dd / 第4節 A bb 1-1 aa
 *   第5節 H aa 3-0 cc / 第6節 A dd 2-1 aa / 第7節 H aa 0-2 bb
 */
function season(matches: Match[] = defaultMatches()): SeasonData {
  return {
    season: "2025",
    category: "j2",
    totalRounds: 10,
    updatedAt: "2026-09-01T00:00:00.000Z",
    clubs: [club("aa", "#B71940"), club("bb", "#0F4FA8"), club("cc", "#00A040"), club("dd", "#F39800")],
    matches,
  };
}

function defaultMatches(): Match[] {
  return [
    played(1, "aa", "bb", 2, 0),
    played(2, "cc", "aa", 0, 1),
    played(3, "aa", "dd", 0, 1),
    played(4, "bb", "aa", 1, 1),
    played(5, "aa", "cc", 3, 0),
    played(6, "dd", "aa", 2, 1),
    played(7, "aa", "bb", 0, 2),
  ];
}

const rowOf = (rows: ReturnType<typeof computeStandings>, clubId: string) => rows.find((r) => r.clubId === clubId)!;

/** 表に出ている [clubId, 順位, 前節比, 勝ち点] */
function tableRows(container: HTMLElement) {
  return [...container.querySelectorAll("tr[data-club-id]")].map((tr) => {
    const cells = tr.querySelectorAll("td");
    return [tr.getAttribute("data-club-id"), Number(cells[0].textContent), cells[1].textContent, Number(cells[3].textContent)];
  });
}

/** computeStandings の結果を、前節比つきで表と同じ形にする */
function expectedRows(data: SeasonData, round: number, table: "all" | "home" | "away" | "form") {
  const previous = new Map(computeStandings(data, round - 1, table).map((r) => [r.clubId, r.rank]));
  return computeStandings(data, round, table).map((r) => {
    const before = round === 1 ? r.rank : previous.get(r.clubId)!;
    const change = before === r.rank ? "–" : before > r.rank ? `↑${before - r.rank}` : `↓${r.rank - before}`;
    return [r.clubId, r.rank, change, r.points];
  });
}

const openAt = (query: string) => window.history.replaceState(null, "", `/seasons/2025/j2${query}`);

// AC28：順位表の種類（全体 / ホーム / アウェイ / 直近 5 試合）
describe("AC28 順位表の種類（計算）", () => {
  const data = season();

  it("直近 5 試合：勝・勝・負・分・勝・負・負 のクラブは、最後の 5 試合（負・分・勝・負・負）で 4 点・1勝1分3敗", () => {
    const aa = rowOf(computeStandings(data, 7, "form"), "aa");
    expect(aa).toMatchObject({ played: 5, won: 1, drawn: 1, lost: 3, points: 4, goalsFor: 5, goalsAgainst: 6 });
  });

  it("ホームはホームの試合だけ、アウェイはアウェイの試合だけを数える", () => {
    // aa のホーム：第1・3・5・7節 = 勝・負・勝・負
    expect(rowOf(computeStandings(data, 7, "home"), "aa")).toMatchObject({ played: 4, won: 2, lost: 2, points: 6 });
    // aa のアウェイ：第2・4・6節 = 勝・分・負
    expect(rowOf(computeStandings(data, 7, "away"), "aa")).toMatchObject({ played: 3, won: 1, drawn: 1, lost: 1, points: 4 });
    // 同じ試合でも、相手側は逆の表に入る（bb は第1・7節がアウェイ＝負・勝、第4節がホーム＝分）
    expect(rowOf(computeStandings(data, 7, "away"), "bb")).toMatchObject({ played: 2, won: 1, lost: 1, points: 3 });
    expect(rowOf(computeStandings(data, 7, "home"), "bb")).toMatchObject({ played: 1, drawn: 1, points: 1 });
  });

  it("直近 5 試合は第 N 節までの試合で数える（第 5 節時点なら第 1〜5 節）", () => {
    expect(rowOf(computeStandings(data, 5, "form"), "aa")).toMatchObject({ played: 5, won: 3, drawn: 1, lost: 1, points: 10 });
  });

  it("直近 5 試合は節ではなくキックオフの遅い順に選ぶ（延期されて最後に行われた第 2 節が入る）", () => {
    const matches = defaultMatches().map((m) => (m.round === 2 ? played(2, "cc", "aa", 0, 1, 20) : m));
    // キックオフ順：第1・3・4・5・6・7・2節 → 最後の 5 試合は 分・勝・負・負・勝 = 7 点
    expect(rowOf(computeStandings(season(matches), 7, "form"), "aa")).toMatchObject({ played: 5, won: 2, drawn: 1, lost: 2, points: 7 });
  });

  it("種類を省略すると全体の表になる", () => {
    expect(computeStandings(data, 7)).toEqual(computeStandings(data, 7, "all"));
  });
});

describe("AC28 順位表の種類（画面 2）", () => {
  const data = season();

  it("「ホーム」を選ぶと computeStandings(データ, N, \"home\") と同じ表になり、URL に table=home が付く。「全体」で省略される", () => {
    openAt("");
    const { container } = render(<CategoryView data={data} section="standings" />);
    fireEvent.click(screen.getByRole("tab", { name: "ホーム" }));
    expect(screen.getByRole("tab", { name: "ホーム" })).toHaveAttribute("aria-selected", "true");
    expect(window.location.search).toBe("?table=home");
    expect(tableRows(container)).toEqual(expectedRows(data, 7, "home"));

    fireEvent.click(screen.getByRole("tab", { name: "全体" }));
    expect(window.location.search).toBe("");
    expect(tableRows(container)).toEqual(expectedRows(data, 7, "all"));
  });

  it("前節比は同じ種類の第 N−1 節の表と比べ、スライダーを動かしても種類はそのまま", () => {
    openAt("?table=form");
    const { container } = render(<CategoryView data={data} section="standings" />);
    expect(screen.getByRole("tab", { name: "直近 5 試合" })).toHaveAttribute("aria-selected", "true");
    expect(tableRows(container)).toEqual(expectedRows(data, 7, "form"));

    fireEvent.change(screen.getByRole("slider", { name: "表示する節" }), { target: { value: "6" } });
    expect(screen.getByRole("tab", { name: "直近 5 試合" })).toHaveAttribute("aria-selected", "true");
    expect(window.location.search).toBe("?table=form");
    expect(tableRows(container)).toEqual(expectedRows(data, 6, "form"));
  });

  it("知らない table の値は全体になる", () => {
    openAt("?table=bogus");
    const { container } = render(<CategoryView data={data} section="standings" />);
    expect(screen.getByRole("tab", { name: "全体" })).toHaveAttribute("aria-selected", "true");
    expect(tableRows(container)).toEqual(expectedRows(data, 7, "all"));
  });

  it("タブは左右の矢印キーでも切り替えられる", () => {
    openAt("");
    render(<CategoryView data={data} section="standings" />);
    fireEvent.keyDown(screen.getByRole("tab", { name: "全体" }), { key: "ArrowRight" });
    expect(window.location.search).toBe("?table=home");
    fireEvent.keyDown(screen.getByRole("tab", { name: "ホーム" }), { key: "ArrowLeft" });
    fireEvent.keyDown(screen.getByRole("tab", { name: "全体" }), { key: "ArrowLeft" });
    expect(window.location.search).toBe("?table=form");
  });
});

describe("AC28 順位表 CSV", () => {
  const data = season();
  let downloads: string[];
  let blobs: Blob[];

  beforeEach(() => {
    downloads = [];
    blobs = [];
    URL.createObjectURL = vi.fn((blob: Blob) => {
      blobs.push(blob);
      return "blob:test";
    });
    URL.revokeObjectURL = vi.fn();
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (this: HTMLAnchorElement) {
      downloads.push(this.download);
    });
  });
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("ファイル名は全体なら今までどおり、それ以外は tabletrace_{season}_{category}_{table}_r{N}.csv", () => {
    expect(standingsCsv(data, computeProgress(data), 7).filename).toBe("tabletrace_2025_j2_r7.csv");
    expect(standingsCsv(data, computeProgress(data, "home"), 10, "home").filename).toBe("tabletrace_2025_j2_home_r10.csv");
  });

  it("「順位表 CSV」は選んでいる種類の表を出す", async () => {
    openAt("?table=away");
    render(<CategoryView data={data} section="standings" />);
    fireEvent.click(screen.getByRole("button", { name: "順位表 CSV" }));
    expect(downloads).toEqual(["tabletrace_2025_j2_away_r7.csv"]);
    const text = await blobs[0].text();
    const firstRow = text.replace("﻿", "").split("\r\n")[1].split(",");
    const top = computeStandings(data, 7, "away")[0];
    expect(firstRow[2]).toBe(`${top.clubId.toUpperCase()} クラブ`);
    expect(Number(firstRow[3])).toBe(top.points);
  });
});
