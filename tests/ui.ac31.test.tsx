import { render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ClubDetail } from "@/components/ClubDetail";
import { pointsOutlook } from "@/lib/clubDetail";
import { computeStandings, lastPlayedRound } from "@/lib/standings";
import type { Club, Match, SeasonData } from "@/lib/types";

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn() }) }));

const club = (id: string): Club => ({
  clubId: id,
  sourceTeamId: `src-${id}`,
  category: "j1",
  name: `${id.toUpperCase()} クラブ`,
  shortName: id.toUpperCase(),
  color: "#B71940",
});

/** aa と bb が全 38 節で当たる。第 1〜played 節は終わっていて、results の順に aa の 勝(1-0)/分(1-1)/負(0-1) */
function season(results: ("W" | "D" | "L")[], total = 38): SeasonData {
  const score = { W: [1, 0], D: [1, 1], L: [0, 1] } as const;
  const matches: Match[] = Array.from({ length: total }, (_, i) => {
    const result = results[i];
    return {
      matchId: `m${i + 1}`,
      round: i + 1,
      kickoff: new Date(Date.UTC(2025, 1, 1 + i * 7, 10)).toISOString(),
      homeClubId: "aa",
      awayClubId: "bb",
      status: result ? "finished" : "scheduled",
      homeScore: result ? score[result][0] : null,
      awayScore: result ? score[result][1] : null,
    };
  });
  return {
    season: "2025",
    category: "j1",
    totalRounds: total,
    updatedAt: "2025-01-01T00:00:00.000Z",
    clubs: [club("aa"), club("bb")],
    matches,
  };
}

const outlookOf = (data: SeasonData, clubId: string) =>
  pointsOutlook(data, clubId, computeStandings(data, lastPlayedRound(data)).find((r) => r.clubId === clubId) ?? null);

const outlookText = () => {
  const item = screen.getByText("最終勝ち点の見込み").parentElement!;
  return within(item).getByRole("definition").textContent;
};

// AC31：最終勝ち点の見込み
describe("AC31 最終勝ち点の見込み", () => {
  // 6勝4敗 = 10 試合で 18 点
  const tenGames = season(["W", "W", "W", "W", "W", "W", "L", "L", "L", "L"]);

  it("全 38 試合のうち 10 試合して勝ち点 18 なら「このペースなら 68 点」「最大 102 点」", () => {
    expect(outlookOf(tenGames, "aa")).toEqual({ pace: 68, max: 102 });
    render(<ClubDetail data={tenGames} club={club("aa")} />);
    expect(outlookText()).toBe("このペースなら 68 点最大 102 点");
  });

  it("試合数 0 のクラブでは「このペースなら —」と「最大 {3×全試合数} 点」", () => {
    const none = season([]);
    expect(outlookOf(none, "aa")).toEqual({ pace: null, max: 114 });
    render(<ClubDetail data={none} club={club("aa")} />);
    expect(outlookText()).toBe("このペースなら — 点最大 114 点");
  });

  it("全試合が終わったクラブでは、どちらも今の勝ち点", () => {
    const done = season(["W", "D", "L", "W"], 4);
    // aa：2勝1分1敗 = 7 点
    expect(outlookOf(done, "aa")).toEqual({ pace: 7, max: 7 });
    // bb：1勝1分2敗 = 4 点
    expect(outlookOf(done, "bb")).toEqual({ pace: 4, max: 4 });
  });

  it("全試合数には未実施・延期の試合も入る", () => {
    const data = season(["W", "W"], 4);
    data.matches[2] = { ...data.matches[2], status: "postponed" };
    // 2 試合で 6 点 × 全 4 試合 = 12、最大 6 + 3×2 = 12
    expect(outlookOf(data, "aa")).toEqual({ pace: 12, max: 12 });
  });
});
