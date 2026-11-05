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

const section = () => screen.getByRole("region", { name: /節の試合結果$/ });
const rows = () =>
  within(section())
    .queryAllByRole("listitem")
    .map((li) => li.getAttribute("data-match-id"));
/** 行の各欄（日時・ホーム・スコア・アウェイ）を空白でつないだ文 */
const textOf = (matchId: string) =>
  [...section().querySelector(`[data-match-id="${matchId}"]`)!.children].map((el) => el.textContent).join(" ");

// AC36：節の試合結果
describe("AC36 節の試合結果", () => {
  it("スライダーを第 5 節にすると「第5節の試合結果」と第 5 節の全試合がキックオフ順に出る", () => {
    render(<CategoryView data={season()} />);
    // 初期値は消化済みの最大節（第 8 節）
    expect(screen.getByRole("heading", { name: "第8節の試合結果" })).toBeInTheDocument();
    fireEvent.change(screen.getByRole("slider"), { target: { value: "5" } });
    expect(screen.getByRole("heading", { name: "第5節の試合結果" })).toBeInTheDocument();
    // キックオフ順：dd-aa（12:00）→ cc-dd（14:00）→ bb-cc（18:00）→ aa-bb（9/30。延期のあと終了）
    expect(rows()).toEqual(["r5-da", "r5-cd", "r5-bc", "r5-ab"]);
  });

  it("finished は 2–1 のようなスコア、postponed は「延期」、scheduled は「未実施」", () => {
    render(<CategoryView data={season()} />);
    fireEvent.change(screen.getByRole("slider"), { target: { value: "5" } });
    expect(textOf("r5-cd")).toBe("9/5(土) 14:00 J1CC クラブ 2–1 J1DD クラブ");
    expect(textOf("r5-bc")).toMatch(/J1BB クラブ 延期 J1CC クラブ$/);
    expect(textOf("r5-da")).toMatch(/J1DD クラブ 未実施 J1AA クラブ$/);
  });

  it("延期されて第 8 節のあとに終わった試合は、第 5 節の行にスコアつきで出る（日時は実際のキックオフ）", () => {
    render(<CategoryView data={season()} />);
    fireEvent.change(screen.getByRole("slider"), { target: { value: "5" } });
    expect(textOf("r5-ab")).toBe("9/30(水) 19:00 J1AA クラブ 1–1 J1BB クラブ");
    fireEvent.change(screen.getByRole("slider"), { target: { value: "8" } });
    expect(rows()).toEqual(["r8-ac"]);
  });

  it("試合の無い節では「この節の試合はありません」", () => {
    render(<CategoryView data={season()} />);
    fireEvent.change(screen.getByRole("slider"), { target: { value: "6" } });
    expect(within(section()).getByText("この節の試合はありません")).toBeInTheDocument();
  });

  it("前後ボタンでも節が変わり、クラブ名は画面 3 へのリンク", () => {
    render(<CategoryView data={season()} />);
    fireEvent.click(screen.getByRole("button", { name: "前の節" }));
    expect(screen.getByRole("heading", { name: "第7節の試合結果" })).toBeInTheDocument();
    fireEvent.change(screen.getByRole("slider"), { target: { value: "5" } });
    const links = within(section()).getAllByRole("link", { name: "J1CC クラブ" });
    expect(links).toHaveLength(2);
    for (const link of links) expect(link).toHaveAttribute("href", "/j1/clubs/j1cc");
  });

  it("次節の対戦カードより上に置く", () => {
    const data = season();
    data.updatedAt = "2026-09-01T00:00:00.000Z";
    data.matches.push(m("r9-bd", 9, "j1bb", "j1dd", "2026-10-03T10:00:00Z", "scheduled"));
    render(<CategoryView data={data} />);
    const next = screen.getByRole("region", { name: /^次節/ });
    expect(section().compareDocumentPosition(next) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });
});
