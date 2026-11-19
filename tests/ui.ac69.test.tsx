import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { ClubDetail } from "@/components/ClubDetail";
import type { Match, SeasonData } from "@/lib/types";
import { match, season } from "./helpers";

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn() }) }));

/** x の試合：第 1〜3 節 finished・第 4・5 節 scheduled */
function data(matches: Match[]): SeasonData {
  return season(["x", "p", "q"], matches);
}

const fiveRounds = () =>
  data([
    match(1, "x", "p", [1, 0]),
    match(2, "q", "x", [0, 0]),
    match(3, "x", "q", [0, 2]),
    match(4, "p", "x"),
    match(5, "x", "q"),
  ]);

const region = () => screen.getByRole("region", { name: "節ごとの結果" });
const rowsOf = () => within(within(region()).getByRole("table")).getAllByRole("row").slice(1);
const rounds = () => rowsOf().map((tr) => Number(tr.querySelector("td")!.textContent));

const render5 = (d: SeasonData) => render(<ClubDetail data={d} club={d.clubs[0]} />);

// AC69：節ごとの結果の未実施の折りたたみ
describe("AC69 節ごとの結果の未実施の折りたたみ", () => {
  it("初めは終わった第 1〜3 節だけが出て、「未実施の試合を表示（2試合）」がある", () => {
    render5(fiveRounds());
    expect(rounds()).toEqual([1, 2, 3]);
    const button = within(region()).getByRole("button", { name: "未実施の試合を表示（2試合）" });
    expect(button).toHaveAttribute("aria-expanded", "false");
  });

  it("押すと第 1〜5 節が節の順に出て（第 4・5 節は薄い表示）「未実施の試合を隠す」になり、もう一度押すと戻る", async () => {
    const user = userEvent.setup();
    render5(fiveRounds());
    await user.click(within(region()).getByRole("button", { name: "未実施の試合を表示（2試合）" }));
    expect(rounds()).toEqual([1, 2, 3, 4, 5]);
    expect(rowsOf().map((tr) => tr.classList.contains("row-pending"))).toEqual([false, false, false, true, true]);
    const button = within(region()).getByRole("button", { name: "未実施の試合を隠す" });
    expect(button).toHaveAttribute("aria-expanded", "true");

    await user.click(button);
    expect(rounds()).toEqual([1, 2, 3]);
  });

  it("延期の試合も未実施として隠れる", () => {
    const d = data([
      match(1, "x", "p", [1, 0]),
      match(2, "q", "x", [0, 0], "postponed"),
      match(3, "x", "q", [0, 2]),
    ]);
    render5(d);
    expect(rounds()).toEqual([1, 3]);
    expect(within(region()).getByRole("button", { name: "未実施の試合を表示（1試合）" })).toBeInTheDocument();
  });

  it("終わった試合が無いクラブでは初めから全試合が出てボタンは無い。未実施が無いクラブにもボタンは無い", () => {
    const { unmount } = render5(data([match(1, "x", "p"), match(2, "q", "x")]));
    expect(rounds()).toEqual([1, 2]);
    expect(within(region()).queryByRole("button")).toBeNull();
    unmount();

    render5(data([match(1, "x", "p", [1, 0]), match(2, "q", "x", [2, 2])]));
    expect(rounds()).toEqual([1, 2]);
    expect(within(region()).queryByRole("button")).toBeNull();
  });

  it("各行の対戦相手は名前だけで、画像も色見本も出ない", () => {
    render5(fiveRounds());
    for (const tr of rowsOf()) {
      const cell = tr.querySelectorAll("td")[3];
      expect(cell.querySelector("img, .swatch")).toBeNull();
      expect(within(cell).getByRole("link")).toBeInTheDocument();
    }
  });
});
