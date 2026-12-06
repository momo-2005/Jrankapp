import { render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CategoryView } from "@/components/CategoryView";
import { clubMatchRows, clubSummary, formatKickoff } from "@/lib/clubDetail";
import { FAVORITES_KEY } from "@/lib/favorites";
import type { Match, SeasonData } from "@/lib/types";
import { seasonFor } from "./uiFixture";

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn() }) }));

const upcoming = (id: string, round: number, home: string, away: string, kickoff: string): Match => ({
  matchId: id,
  round,
  kickoff,
  homeClubId: home,
  awayClubId: away,
  status: "scheduled",
  homeScore: null,
  awayScore: null,
});

/**
 * uiFixture の j1（第 1〜3 節消化）に、updatedAt（9/2）より後の試合を足したもの。
 *   aa：第5節 A dd 9/1（updatedAt より前）/ 第4節 H bb 9/6 / 第6節 A cc 9/12 → 次の試合は第4節
 *   cc：第6節 H aa 9/12 だけ
 *   dd：次の試合なし
 */
function season(): SeasonData {
  const base = seasonFor("j1");
  return {
    ...base,
    updatedAt: "2026-09-02T00:00:00.000Z",
    matches: [
      ...base.matches.filter((m) => m.round <= 3 && m.status === "finished"),
      upcoming("r5-da", 5, "j1dd", "j1aa", "2026-09-01T10:00:00Z"),
      upcoming("r4-ab", 4, "j1aa", "j1bb", "2026-09-06T10:00:00Z"),
      upcoming("r6-ca", 6, "j1cc", "j1aa", "2026-09-12T10:00:00Z"),
    ],
  };
}

const favoritesAre = (ids: string[]) => window.localStorage.setItem(FAVORITES_KEY, JSON.stringify(ids));
const list = () => screen.getByRole("list", { name: "お気に入りクラブの次の試合" });
const lines = () => within(list()).getAllByRole("listitem");

beforeEach(() => {
  window.localStorage.clear();
});
afterEach(() => {
  vi.restoreAllMocks();
});

// AC30：お気に入りクラブの次の試合
describe("AC30 お気に入りの次の試合", () => {
  const data = season();

  it("このカテゴリのクラブ 1 つ・別カテゴリのクラブ 1 つを登録すると、このカテゴリのクラブの 1 行だけが出る", () => {
    favoritesAre(["j2aa", "j1aa"]);
    render(<CategoryView data={data} />);
    expect(lines()).toHaveLength(1);
    expect(lines()[0]).toHaveTextContent("★ J1AA クラブの次の試合：第4節 9/6(日) 19:00 H J1BB クラブ");
  });

  it("次の試合は画面 3 の要約の「次の試合」と同じ試合になる", () => {
    favoritesAre(["j1aa", "j1cc"]);
    render(<CategoryView data={data} />);
    const expected = ["j1aa", "j1cc"].map((id) => {
      const next = clubSummary(data, id, clubMatchRows(data, id)).next!;
      const name = data.clubs.find((c) => c.clubId === id)!.name;
      return `★ ${name}の次の試合：第${next.match.round}節 ${formatKickoff(next.match.kickoff)} ${next.isHome ? "H" : "A"} ${next.opponent!.name}`;
    });
    // 登録順に並ぶ
    expect(lines().map((li) => li.textContent)).toEqual(expected);
  });

  it("クラブ名は画面 3、対戦相手名は相手の画面 3 へのリンク", () => {
    favoritesAre(["j1aa"]);
    render(<CategoryView data={data} />);
    expect(within(lines()[0]).getByRole("link", { name: "J1AA クラブ" })).toHaveAttribute("href", "/j1/clubs/j1aa");
    expect(within(lines()[0]).getByRole("link", { name: "J1BB クラブ" })).toHaveAttribute("href", "/j1/clubs/j1bb");
  });

  it("次の試合が無いクラブの行は出ず、1 行も無ければ欄ごと出ない", () => {
    favoritesAre(["j1dd"]);
    render(<CategoryView data={data} />);
    expect(screen.queryByRole("list", { name: "お気に入りクラブの次の試合" })).not.toBeInTheDocument();
  });

  it("お気に入りが無い・このカテゴリに無いときは欄ごと出ない", () => {
    const { unmount } = render(<CategoryView data={data} />);
    expect(screen.queryByRole("list", { name: "お気に入りクラブの次の試合" })).not.toBeInTheDocument();
    unmount();

    favoritesAre(["j2aa"]);
    render(<CategoryView data={data} />);
    expect(screen.queryByRole("list", { name: "お気に入りクラブの次の試合" })).not.toBeInTheDocument();
  });

  it("localStorage が例外を投げても画面はエラーにならず、欄が出ないだけ", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    render(<CategoryView data={data} />);
    expect(screen.queryByRole("list", { name: "お気に入りクラブの次の試合" })).not.toBeInTheDocument();
    // ほかの欄はそのまま出る（推移グラフのページのグラフの種類のタブ）
    expect(screen.getByRole("tab", { name: "勝ち点推移" })).toBeInTheDocument();
  });
});
