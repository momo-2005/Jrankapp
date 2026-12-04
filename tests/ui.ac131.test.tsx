import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { HomeView } from "@/components/HomeView";
import { matchDates } from "@/lib/home";
import type { CupData, CupMatch, SeasonData } from "@/lib/types";
import { seasonFor } from "./uiFixture";

// AC131 カップ戦の日もカレンダーに点（spec 4 章「トップページ `/`」の「試合のある日」）

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn() }), usePathname: () => "/" }));

const cupMatch = (matchId: string, kickoff: string, home: string, away: string, status: CupMatch["status"]): CupMatch => ({
  matchId,
  round: 150,
  kickoff,
  homeTeamId: home,
  awayTeamId: away,
  status,
  homeScore: null,
  awayScore: null,
  decidedBy: null,
});

const EMPERORS: CupData = {
  cup: "emperors",
  season: "2026",
  updatedAt: "2026-11-20T00:00:00.000Z",
  teams: [
    { teamId: "t-a", name: "A FC", clubId: "j1aa" },
    { teamId: "t-b", name: "B FC", clubId: "j1bb" },
    { teamId: "u-1", name: "Tokyo Univ" },
    { teamId: "u-2", name: "Osaka Univ" },
  ],
  matches: [
    // 11/25（JST）：J クラブが出る scheduled の試合だけ → 入る（UTC では 11/24 だが JST で判定）
    cupMatch("c-jclub", "2026-11-24T16:00:00Z", "t-a", "u-1", "scheduled"),
    // 11/26：大学どうしの試合だけ → 入らない
    cupMatch("c-univ", "2026-11-26T05:00:00Z", "u-1", "u-2", "scheduled"),
    // 11/27：J クラブの postponed の試合だけ → 入らない
    cupMatch("c-post", "2026-11-27T05:00:00Z", "t-a", "t-b", "postponed"),
  ],
};

// リーグ戦は 2026-08 にしか試合が無い（uiFixture）
const seasons = (): SeasonData[] => [seasonFor("j1")];

describe("AC131 カップ戦の日もカレンダーに点", () => {
  it("J クラブが出るカップ戦だけの日は入り、大学どうし・延期だけの日は入らない", () => {
    const dates = matchDates(seasons(), [EMPERORS]);
    expect(dates).toContain("2026-11-25");
    expect(dates).not.toContain("2026-11-24");
    expect(dates).not.toContain("2026-11-26");
    expect(dates).not.toContain("2026-11-27");
  });

  it("カップ戦を渡さなければ今までどおりリーグ戦の日だけ（古い順・重複なし）", () => {
    const dates = matchDates(seasons());
    expect(dates.every((d) => d.startsWith("2026-08-"))).toBe(true);
    expect(dates).toEqual([...new Set(dates)].sort());
  });

  it("カレンダーで 11/25 の読み上げ名は「11月25日 試合あり」、11/26 は「11月26日」", () => {
    render(<HomeView today="2026-11-20" selected="2026-11-20" rows={[]} matchDates={matchDates(seasons(), [EMPERORS])} />);
    fireEvent.click(screen.getByRole("button", { name: "カレンダー" }));
    const dialog = screen.getByRole("dialog", { name: "カレンダー" });
    expect(dialog.querySelector('[aria-label="11月25日 試合あり"]')).not.toBeNull();
    expect(dialog.querySelector('[aria-label="11月26日"]')).not.toBeNull();
    expect(dialog.querySelector('[aria-label="11月27日"]')).not.toBeNull();
  });
});
