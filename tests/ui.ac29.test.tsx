import { fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { CategoryView } from "@/components/CategoryView";
import { FAVORITES_KEY } from "@/lib/favorites";
import { finalRound, nextRound } from "@/lib/nextRound";
import { computeStandings } from "@/lib/standings";
import type { Match, SeasonData } from "@/lib/types";
import { seasonFor } from "./uiFixture";

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn() }), usePathname: () => "/j1" }));

const upcoming = (id: string, round: number, home: string, away: string, kickoff: string, status: Match["status"] = "scheduled"): Match => ({
  matchId: id,
  round,
  kickoff,
  homeClubId: home,
  awayClubId: away,
  status,
  homeScore: null,
  awayScore: null,
});

/**
 * uiFixture の j1（第 1〜3 節消化。第 3 節 bb-dd は延期）に、updatedAt より後の試合を足したもの。
 *   第 4 節：aa-bb 9/6 / cc-dd 9/5 / bb-cc 9/5 09:00 延期
 *   第 5 節：dd-aa 9/1（updatedAt より前のキックオフ。まだ scheduled のまま）
 *   第 6 節：aa-cc 9/12（最終節）
 */
function season(): SeasonData {
  const base = seasonFor("j1");
  return {
    ...base,
    updatedAt: "2026-09-02T00:00:00.000Z",
    matches: [
      ...base.matches.filter((m) => m.round <= 3),
      upcoming("r4-ab", 4, "j1aa", "j1bb", "2026-09-06T10:00:00Z"),
      upcoming("r4-cd", 4, "j1cc", "j1dd", "2026-09-05T10:00:00Z"),
      upcoming("r4-bc", 4, "j1bb", "j1cc", "2026-09-05T09:00:00Z", "postponed"),
      upcoming("r5-da", 5, "j1dd", "j1aa", "2026-09-01T10:00:00Z"),
      upcoming("r6-ac", 6, "j1aa", "j1cc", "2026-09-12T10:00:00Z"),
    ],
  };
}

const section = () => screen.getByRole("region", { name: /の試合$/ });
const rows = () => within(section()).getAllByRole("listitem");
const heading = () => within(section()).getByRole("heading", { level: 2 });
const slider = () => screen.getByRole("slider", { name: "表示する節" });
const nextButton = () => within(section()).getByRole("button", { name: "次の節の試合" });

beforeEach(() => {
  window.localStorage.clear();
  window.sessionStorage.clear();
  window.history.replaceState(null, "", "/j1?section=results");
});

// AC29：節ごとの試合のこれからの節
describe("AC29 節ごとの試合のこれからの節", () => {
  const data = season();

  it("次節は updatedAt 以降の scheduled の試合のうち最も早い試合の節。最終節は試合の round の最大値", () => {
    expect(nextRound(data)?.round).toBe(4);
    expect(finalRound(data)).toBe(6);
  });

  it("「次の節」で第 4 節へ進むと、第 4 節の全試合がキックオフ順に並び、scheduled は「vs」、延期は「延期」", () => {
    render(<CategoryView data={data} />);
    expect(heading()).toHaveTextContent("第3節の試合");
    fireEvent.click(nextButton());
    expect(heading()).toHaveTextContent("第4節の試合");
    expect(rows().map((li) => li.dataset.matchId)).toEqual(["r4-bc", "r4-cd", "r4-ab"]);
    expect(rows()[0].querySelector(".round-score")).toHaveTextContent(/^延期$/);
    expect(rows()[1].querySelector(".round-score")).toHaveTextContent(/^vs$/);
  });

  it("scheduled の行には第 3 節終了時点の「{順位}位・{勝ち点}点」が出て、延期の行には出ない。スライダーを動かしても変わらない", () => {
    render(<CategoryView data={data} />);
    fireEvent.click(nextButton());
    const latest = new Map(computeStandings(data, 3).map((r) => [r.clubId, r]));
    const expected = (id: string) => `${latest.get(id)!.rank}位・${latest.get(id)!.points}点`;

    const [postponed, cd] = rows();
    // 9/5 19:00（日本時間）・CC ホーム・DD アウェイ
    expect(cd).toHaveTextContent("9/5(土) 19:00");
    expect(cd).toHaveTextContent(`J1CC クラブ${expected("j1cc")}`);
    expect(cd).toHaveTextContent(`J1DD クラブ${expected("j1dd")}`);
    expect(postponed).not.toHaveTextContent("位・");

    // 先の節を見ている間、順位表のスライダーは第 3 節のまま
    expect(slider()).toHaveValue("3");
    // 順位表の種類を変えても、全体の表の値のまま
    fireEvent.click(screen.getByRole("tab", { name: "アウェイ" }));
    expect(rows()[1]).toHaveTextContent(`J1CC クラブ${expected("j1cc")}`);
  });

  it("順位表のスライダーを動かすと、節ごとの試合もその節に戻る", () => {
    render(<CategoryView data={data} />);
    fireEvent.click(nextButton());
    fireEvent.change(slider(), { target: { value: "2" } });
    expect(heading()).toHaveTextContent("第2節の試合");
  });

  it("最終節（第 6 節）では「次の節」が押せない", () => {
    render(<CategoryView data={data} />);
    fireEvent.click(nextButton());
    fireEvent.click(nextButton());
    fireEvent.click(nextButton());
    expect(heading()).toHaveTextContent("第6節の試合");
    expect(nextButton()).toBeDisabled();
  });

  it("?section=next で開くと「節ごとの試合」が選ばれて第 4 節が出て、URL が ?section=results に書き換わる", () => {
    window.history.replaceState(null, "", "/j1?section=next");
    render(<CategoryView data={data} />);
    expect(screen.getAllByRole("tab", { name: "節ごとの試合" })[0]).toHaveAttribute("aria-selected", "true");
    expect(heading()).toHaveTextContent("第4節の試合");
    expect(window.location.search).toBe("?section=results");
  });

  it("クラブ名は、そのクラブの画面 3 へのリンク", () => {
    render(<CategoryView data={data} />);
    fireEvent.click(nextButton());
    expect(within(rows()[1]).getByRole("link", { name: "J1CC クラブ" })).toHaveAttribute("href", "/j1/clubs/j1cc");
  });

  it("お気に入りのクラブには目印と、読み上げだけの「（お気に入り）」が付く。ほかのクラブは変わらない", () => {
    window.localStorage.setItem(FAVORITES_KEY, JSON.stringify(["j1dd"]));
    render(<CategoryView data={data} />);
    fireEvent.click(nextButton());
    const cd = rows()[1];
    const dd = cd.querySelector('[data-club-id="j1dd"]')!;
    const cc = cd.querySelector('[data-club-id="j1cc"]')!;
    expect(dd).toHaveClass("favorite-club");
    expect(dd).toHaveTextContent("（お気に入り）");
    expect(cc).not.toHaveClass("favorite-club");
    expect(cc).not.toHaveTextContent("（お気に入り）");
  });

  it("消化済みの試合が無いときは、次節（第 4 節）から始まり、順位・勝ち点を出さない", () => {
    const base = season();
    const fresh: SeasonData = { ...base, matches: base.matches.filter((m) => m.status !== "finished") };
    render(<CategoryView data={fresh} />);
    expect(heading()).toHaveTextContent("第4節の試合");
    expect(rows()[1]).toHaveTextContent("J1CC クラブvsJ1DD クラブ");
    expect(section()).not.toHaveTextContent("位・");
  });
});
