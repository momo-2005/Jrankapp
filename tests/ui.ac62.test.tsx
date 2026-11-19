import { render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ClubDetail } from "@/components/ClubDetail";
import { club, match, season } from "./helpers";
import { FIXTURES } from "./uiFixture";

vi.mock("next/navigation", () => ({
  notFound: vi.fn(() => {
    throw new Error("NOT_FOUND");
  }),
  redirect: vi.fn(),
  useRouter: () => ({ replace: vi.fn() }),
}));

vi.mock("@/lib/data", () => ({
  isCategory: (v: string) => v === "j1" || v === "j2" || v === "j3",
  getSeason: (c: "j1" | "j2" | "j3") => FIXTURES[c],
  getAllSeasons: () => Object.values(FIXTURES),
  findClub: (d: { clubs: { clubId: string }[] }, id: string) => d.clubs.find((c) => c.clubId === id),
}));

const { default: ClubPage } = await import("@/app/[category]/clubs/[clubId]/page");
const params = (category: string, clubId: string) =>
  ({ params: Promise.resolve({ category, clubId }) }) as never;

/** 順位の見通しの名残（項目名・文章・バー）が画面のどこにも無いこと */
function expectNoOutlook() {
  expect(screen.queryByText("順位の見通し")).toBeNull();
  const text = document.body.textContent ?? "";
  for (const word of ["最終順位は", "残りを全勝し", "勝ち点だけで数えた範囲です"]) expect(text).not.toContain(word);
  expect(document.querySelector(".rank-bar")).toBeNull();
}

// AC62：順位の見通しは削除した。残り試合があってもシーズンが終わっていても出ない
describe("AC62 順位の見通し（削除）", () => {
  it("残りの試合があるシーズンのクラブ詳細ページに出ない。最終勝ち点の見込みは今までどおり出る", async () => {
    render(await ClubPage(params("j1", "j1aa")));
    expectNoOutlook();
    const summary = screen.getByRole("region", { name: "現在の成績" });
    expect(within(summary).getByText("最終勝ち点の見込み", { selector: "dt" })).toBeInTheDocument();
  });

  it("全試合が終わったシーズンでも出ない", () => {
    const done = season(["a", "b", "c"], [match(1, "a", "c", [3, 0]), match(2, "b", "c", [1, 0])]);
    render(<ClubDetail data={done} club={club("b")} />);
    expectNoOutlook();
    expect(screen.getByText("最終勝ち点の見込み", { selector: "dt" })).toBeInTheDocument();
  });
});
