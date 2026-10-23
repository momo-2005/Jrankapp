import { fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { CategoryView } from "@/components/CategoryView";
import { FAVORITES_KEY } from "@/lib/favorites";
import { nextRound } from "@/lib/nextRound";
import { computeStandings } from "@/lib/standings";
import type { Match, SeasonData } from "@/lib/types";
import { seasonFor } from "./uiFixture";

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn() }) }));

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
 *   第 4 節：aa-bb 9/6 / cc-dd 9/5（キックオフが早いのはこちら）/ bb-cc 延期
 *   第 5 節：dd-aa 9/1（updatedAt より前のキックオフ。まだ scheduled のまま）
 *   第 6 節：aa-cc 9/12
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

const section = () => screen.getByRole("region", { name: /^次節/ });
const cards = () => within(section()).getAllByRole("listitem");

beforeEach(() => {
  window.localStorage.clear();
});

// AC29：次節の対戦カード
describe("AC29 次節の対戦カード", () => {
  const data = season();

  it("updatedAt 以降の scheduled の試合のうち最も早い試合の節が次節になり、その節の試合だけがキックオフ順に並ぶ", () => {
    expect(nextRound(data)).toEqual({
      round: 4,
      matches: [data.matches.find((m) => m.matchId === "r4-cd"), data.matches.find((m) => m.matchId === "r4-ab")],
    });

    render(<CategoryView data={data} />);
    expect(within(section()).getByRole("heading", { name: "次節 第4節" })).toBeInTheDocument();
    // 延期（bb-cc）・updatedAt より前（第 5 節）・ほかの節（第 6 節）は並ばない
    expect(cards().map((li) => li.getAttribute("data-match-id"))).toEqual(["r4-cd", "r4-ab"]);
  });

  it("キックオフが同じなら matchId の昇順", () => {
    const base = season();
    const tie: SeasonData = {
      ...base,
      matches: [
        ...base.matches.filter((m) => m.round <= 3),
        upcoming("r4-z", 4, "j1aa", "j1bb", "2026-09-05T10:00:00Z"),
        upcoming("r4-a", 4, "j1cc", "j1dd", "2026-09-05T10:00:00Z"),
      ],
    };
    expect(nextRound(tie)?.matches.map((m) => m.matchId)).toEqual(["r4-a", "r4-z"]);
  });

  it("各カードに日時と、消化済みの最大節の終了時点の「{順位}位・{勝ち点}点」が出る。スライダーを動かしても変わらない", () => {
    render(<CategoryView data={data} />);
    const latest = new Map(computeStandings(data, 3).map((r) => [r.clubId, r]));
    const expected = (id: string) => `${latest.get(id)!.rank}位・${latest.get(id)!.points}点`;
    const texts = () => cards().map((li) => li.textContent);

    const [first] = cards();
    // 9/5 19:00（日本時間）・CC ホーム・DD アウェイ
    expect(first).toHaveTextContent("9/5(土) 19:00");
    expect(first).toHaveTextContent(`J1CC クラブ${expected("j1cc")}`);
    expect(first).toHaveTextContent(`J1DD クラブ${expected("j1dd")}`);
    expect(within(first).getByText("vs")).toBeInTheDocument();

    const before = texts();
    fireEvent.change(screen.getByRole("slider", { name: "表示する節" }), { target: { value: "1" } });
    expect(texts()).toEqual(before);
    // 順位表の種類を変えても、全体の表の値のまま
    fireEvent.click(screen.getByRole("tab", { name: "アウェイ" }));
    expect(texts()).toEqual(before);
  });

  it("updatedAt ちょうどにキックオフする試合も次節に入る", () => {
    const base = season();
    const exact: SeasonData = {
      ...base,
      matches: [...base.matches, upcoming("r5-exact", 5, "j1bb", "j1dd", base.updatedAt)],
    };
    expect(nextRound(exact)).toEqual({ round: 5, matches: [exact.matches.at(-1)] });
  });

  it("クラブ名は、そのクラブの画面 3 へのリンク", () => {
    render(<CategoryView data={data} />);
    expect(within(cards()[0]).getByRole("link", { name: "J1CC クラブ" })).toHaveAttribute("href", "/j1/clubs/j1cc");
  });

  it("お気に入りのクラブには目印と、読み上げだけの「（お気に入り）」が付く。ほかのクラブは変わらない", () => {
    window.localStorage.setItem(FAVORITES_KEY, JSON.stringify(["j1dd"]));
    render(<CategoryView data={data} />);
    const [first] = cards();
    const dd = first.querySelector('[data-club-id="j1dd"]')!;
    const cc = first.querySelector('[data-club-id="j1cc"]')!;
    expect(dd).toHaveClass("favorite-club");
    expect(dd).toHaveTextContent("（お気に入り）");
    expect(cc).not.toHaveClass("favorite-club");
    expect(cc).not.toHaveTextContent("（お気に入り）");
  });

  it("updatedAt 以降の scheduled の試合が無いシーズン（過去シーズン）では欄ごと出ない", () => {
    const past: SeasonData = { ...seasonFor("j1"), season: "2025", matches: seasonFor("j1").matches.filter((m) => m.status === "finished") };
    expect(nextRound(past)).toBeNull();
    render(<CategoryView data={past} />);
    expect(screen.queryByRole("region", { name: /^次節/ })).not.toBeInTheDocument();
  });

  it("消化済みの試合が無いときは、順位・勝ち点を出さずにカードだけ出す", () => {
    const base = season();
    const fresh: SeasonData = { ...base, matches: base.matches.filter((m) => m.status !== "finished") };
    render(<CategoryView data={fresh} />);
    expect(cards()[0]).toHaveTextContent("J1CC クラブvsJ1DD クラブ");
    expect(cards()[0]).not.toHaveTextContent("位・");
  });
});
