import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { ClubDetail } from "@/components/ClubDetail";
import type { SimilarPastView } from "@/lib/similarPast";
import { club, match, season } from "./helpers";

const replace = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace }) }));

const data = season(["x", "p"], [match(1, "x", "p", [1, 0])]);

/** 該当 n クラブ（並び＝5.8 の順に a0, a1, …）の過去の似た勝ち点のクラブ */
const view = (n: number): SimilarPastView => {
  const clubs = Array.from({ length: n }, (_, i) => ({
    season: "2025",
    clubId: `a${i}`,
    pointsAtRound: 18,
    finalRank: i + 1,
  }));
  return {
    round: 10,
    points: 18,
    seasons: ["2025"],
    clubs,
    names: Object.fromEntries(clubs.map((c) => [`2025:${c.clubId}`, `A${c.clubId.slice(1)} クラブ`])),
  };
};

const region = () => screen.getByRole("region", { name: /だった過去のクラブ$/ });
const names = () =>
  within(region())
    .getAllByRole("row")
    .slice(1)
    .map((row) => within(row).getAllByRole("cell")[1].textContent);

// AC68：過去の似た勝ち点のクラブの折りたたみ
describe("AC68 過去の似た勝ち点のクラブの折りたたみ", () => {
  it("5 クラブなら先頭 3 クラブだけが出て「さらに表示（残り 2クラブ）」があり、件数は 5 クラブで数える", () => {
    render(<ClubDetail data={data} club={club("x")} similar={view(5)} />);
    expect(names()).toEqual(["A0 クラブ", "A1 クラブ", "A2 クラブ"]);
    const button = within(region()).getByRole("button", { name: "さらに表示（残り 2クラブ）" });
    expect(button).toHaveAttribute("aria-expanded", "false");
    // 1〜5 位の平均 3.0・最高 1・最低 5（折りたたんだ 2 クラブも数える）
    expect(region().textContent).toContain("5クラブ　最終順位 平均 3.0位・最高 1位・最低 5位");
  });

  it("押すと 5 クラブが並びの順に出て「折りたたむ」になり、もう一度押すと 3 行に戻る。URL は変わらない", async () => {
    const user = userEvent.setup();
    const before = window.location.href;
    render(<ClubDetail data={data} club={club("x")} similar={view(5)} />);
    await user.click(within(region()).getByRole("button", { name: "さらに表示（残り 2クラブ）" }));
    expect(names()).toEqual(["A0 クラブ", "A1 クラブ", "A2 クラブ", "A3 クラブ", "A4 クラブ"]);
    const button = within(region()).getByRole("button", { name: "折りたたむ" });
    expect(button).toHaveAttribute("aria-expanded", "true");

    await user.click(button);
    expect(names()).toEqual(["A0 クラブ", "A1 クラブ", "A2 クラブ"]);
    expect(within(region()).getByRole("button", { name: "さらに表示（残り 2クラブ）" })).toBeInTheDocument();
    expect(window.location.href).toBe(before);
    expect(replace).not.toHaveBeenCalled();
  });

  it("3 クラブ以下ならボタンは無い", () => {
    const { unmount } = render(<ClubDetail data={data} club={club("x")} similar={view(3)} />);
    expect(names()).toHaveLength(3);
    expect(within(region()).queryByRole("button")).toBeNull();
    unmount();

    render(<ClubDetail data={data} club={club("x")} similar={view(1)} />);
    expect(within(region()).queryByRole("button")).toBeNull();
  });
});
