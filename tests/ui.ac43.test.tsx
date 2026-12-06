import { fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { CategoryView } from "@/components/CategoryView";
import { computeStandings } from "@/lib/standings";
import type { Match, SeasonData } from "@/lib/types";
import { seasonFor } from "./uiFixture";

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn() }) }));

const upcoming = (id: string, home: string, away: string, kickoff: string): Match => ({
  matchId: id,
  round: 4,
  kickoff,
  homeClubId: home,
  awayClubId: away,
  status: "scheduled",
  homeScore: null,
  awayScore: null,
});

/**
 * uiFixture の j1（第 1〜3 節消化）。
 *   第 3 節：aa 0-0 cc / bb 延期 dd
 *   第 4 節（次節）：cc-dd 10/25 / aa-bb 10/26（どちらも updatedAt より後）
 */
function season(): SeasonData {
  const base = seasonFor("j1");
  return {
    ...base,
    matches: [
      ...base.matches.filter((m) => m.round <= 3),
      upcoming("r4-cd", "j1cc", "j1dd", "2026-10-25T05:00:00Z"),
      upcoming("r4-ab", "j1aa", "j1bb", "2026-10-26T05:00:00Z"),
    ],
  };
}

const roundSection = () => screen.getByRole("region", { name: /^第\d+節の試合$/ });
/** 節ごとの試合を「次の節」で第 4 節（これからの節）へ進める */
const goFuture = () => fireEvent.click(within(roundSection()).getByRole("button", { name: "次の節の試合" }));
const row = (section: HTMLElement, matchId: string) => section.querySelector<HTMLElement>(`[data-match-id="${matchId}"]`)!;
const side = (li: HTMLElement, clubId: string) => li.querySelector<HTMLElement>(`[data-club-id="${clubId}"]`)!;

beforeEach(() => {
  window.localStorage.clear();
});

// AC43：試合の行の揃え
describe("AC43 試合の行の揃え", () => {
  const cases = [
    ["終わった節（第 3 節）", () => {}],
    ["これからの節（第 4 節）", goFuture],
  ] as const;

  it.each(cases)("節ごとの試合の%s：各行は 日時 / ホーム / スコア・vs / アウェイ の 4 つの子要素がこの順に並ぶ", (_, move) => {
    render(<CategoryView data={season()} section="results" />);
    move();
    const items = within(roundSection()).getAllByRole("listitem");
    expect(items.length).toBeGreaterThan(0);
    for (const li of items) {
      const children = [...li.children];
      expect(children).toHaveLength(4);
      expect(children[0]).toHaveClass("next-round-time");
      expect(children[1]).toHaveClass("match-home");
      expect(children[2].className).toMatch(/round-score|next-round-vs/);
      expect(children[3]).toHaveClass("match-away");
    }
  });

  it("scheduled の行の「{順位}位・{勝ち点}点」はクラブ名と同じ欄の中に出る", () => {
    const data = season();
    render(<CategoryView data={data} section="results" />);
    goFuture();
    const latest = new Map(computeStandings(data, 3).map((r) => [r.clubId, r]));
    const li = row(roundSection(), "r4-ab");

    const home = side(li, "j1aa");
    const away = side(li, "j1bb");

    for (const [el, id] of [
      [home, "j1aa"],
      [away, "j1bb"],
    ] as const) {
      const r = latest.get(id)!;
      expect(el).toHaveTextContent(`${r.rank}位・${r.points}点`);
    }
  });
});
