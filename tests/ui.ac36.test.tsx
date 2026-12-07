import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { CategoryView } from "@/components/CategoryView";
import type { Match, SeasonData } from "@/lib/types";
import { seasonFor } from "./uiFixture";

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn() }) }));

const m = (
  id: string,
  round: number,
  home: string,
  away: string,
  kickoff: string,
  status: Match["status"],
  score: [number, number] | null = null,
): Match => ({
  matchId: id,
  round,
  kickoff,
  homeClubId: home,
  awayClubId: away,
  status,
  homeScore: score?.[0] ?? null,
  awayScore: score?.[1] ?? null,
});

/**
 * 第 1〜8 節が終わったシーズン（totalRounds 9）。
 *   第 5 節：cc-dd 2-1（9/5 14:00）/ aa-bb 延期のあと 9/30 に 1-1 で終了 / bb-cc 延期 / dd-aa 未実施（9/5 12:00）
 *   第 6 節：試合なし
 *   第 8 節：aa-cc 0-3
 */
function season(): SeasonData {
  const base = seasonFor("j1");
  return {
    ...base,
    totalRounds: 9,
    matches: [
      ...base.matches.filter((x) => x.round <= 3 && x.status === "finished"),
      m("r5-cd", 5, "j1cc", "j1dd", "2026-09-05T05:00:00Z", "finished", [2, 1]),
      m("r5-ab", 5, "j1aa", "j1bb", "2026-09-30T10:00:00Z", "finished", [1, 1]),
      m("r5-bc", 5, "j1bb", "j1cc", "2026-09-05T09:00:00Z", "postponed"),
      m("r5-da", 5, "j1dd", "j1aa", "2026-09-05T03:00:00Z", "scheduled"),
      m("r8-ac", 8, "j1aa", "j1cc", "2026-09-26T10:00:00Z", "finished", [0, 3]),
    ],
  };
}

const section = () => screen.getByRole("region", { name: /^第\d+節の試合$/ });
const rows = () =>
  within(section())
    .queryAllByRole("listitem")
    .map((li) => li.getAttribute("data-match-id"));
/**
 * 節ごとの試合の前後ボタンで第 n 節まで動かす。節ごとの試合は別のページになり、順位表のスライダーとは共有しない
 * （spec「画面 1：節ごとの試合」の置き場所）
 */
function goToRound(n: number) {
  for (let i = 0; i < 40; i++) {
    const current = Number(/\d+/.exec(screen.getByRole("heading", { name: /^第\d+節の試合$/ }).textContent ?? "")![0]);
    if (current === n) return;
    fireEvent.click(screen.getByRole("button", { name: current > n ? "前の節の試合" : "次の節の試合" }));
  }
  throw new Error(`第${n}節へ動かせない`);
}

/** 行の各欄（日時・ホーム・スコア・アウェイ）を空白でつないだ文 */
const textOf = (matchId: string) =>
  [...section().querySelector(`[data-match-id="${matchId}"]`)!.children].map((el) => el.textContent).join(" ");

// AC36：節ごとの試合（終わった節）
describe("AC36 節ごとの試合（終わった節）", () => {
  it("前後ボタンで第 5 節にすると「第5節の試合」と第 5 節の全試合がキックオフ順に出る", () => {
    render(<CategoryView data={season()} section="results" />);
    // 初期値は消化済みの最大節（第 8 節）
    expect(screen.getByRole("heading", { name: "第8節の試合" })).toBeInTheDocument();
    goToRound(5);
    expect(screen.getByRole("heading", { name: "第5節の試合" })).toBeInTheDocument();
    // キックオフ順：dd-aa（12:00）→ cc-dd（14:00）→ bb-cc（18:00）→ aa-bb（9/30。延期のあと終了）
    expect(rows()).toEqual(["r5-da", "r5-cd", "r5-bc", "r5-ab"]);
  });

  it("finished は 2–1 のようなスコア、postponed は「延期」、scheduled は「vs」。finished・postponed の行に順位・勝ち点は出ない", () => {
    render(<CategoryView data={season()} section="results" />);
    goToRound(5);
    expect(textOf("r5-cd")).toBe("9/5(土) 14:00 J1CC クラブ 2–1 J1DD クラブ");
    expect(textOf("r5-bc")).toBe("9/5(土) 18:00 J1BB クラブ 延期 J1CC クラブ");
    const da = section().querySelector('[data-match-id="r5-da"]')!;
    expect(da.querySelector(".round-score")).toHaveTextContent(/^vs$/);
    // scheduled の行だけ、クラブ名の下に「{順位}位・{勝ち点}点」
    expect(da).toHaveTextContent(/位・\d+点/);
  });

  it("延期されて第 8 節のあとに終わった試合は、第 5 節の行にスコアつきで出る（日時は実際のキックオフ）", () => {
    render(<CategoryView data={season()} section="results" />);
    goToRound(5);
    expect(textOf("r5-ab")).toBe("9/30(水) 19:00 J1AA クラブ 1–1 J1BB クラブ");
    goToRound(8);
    expect(rows()).toEqual(["r8-ac"]);
  });

  it("試合の無い節では「この節の試合はありません」", () => {
    render(<CategoryView data={season()} section="results" />);
    goToRound(6);
    expect(within(section()).getByText("この節の試合はありません")).toBeInTheDocument();
  });

  it("前後ボタンでも節が変わり、クラブ名は画面 3 へのリンク", () => {
    render(<CategoryView data={season()} section="results" />);
    fireEvent.click(screen.getByRole("button", { name: "前の節の試合" }));
    expect(screen.getByRole("heading", { name: "第7節の試合" })).toBeInTheDocument();
    goToRound(5);
    const links = within(section()).getAllByRole("link", { name: "J1CC クラブ" });
    expect(links).toHaveLength(2);
    for (const link of links) expect(link).toHaveAttribute("href", "/j1/clubs/j1cc");
  });

  it("「次節」の欄・タブは無い", () => {
    render(<CategoryView data={season()} section="results" />);
    expect(screen.queryByRole("region", { name: /^次節/ })).toBeNull();
    expect(screen.queryByRole("tab", { name: "次節" })).toBeNull();
  });
});
