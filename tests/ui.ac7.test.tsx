import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { FIXTURES } from "./uiFixture";

vi.mock("next/navigation", () => ({
  notFound: vi.fn(() => {
    throw new Error("NOT_FOUND");
  }),
  redirect: vi.fn(),
}));

vi.mock("@/lib/data", () => ({
  isCategory: (v: string) => v === "j1" || v === "j2" || v === "j3",
  getSeason: (c: "j1" | "j2" | "j3") => FIXTURES[c],
  getAllSeasons: () => Object.values(FIXTURES),
  findClub: (d: { clubs: { clubId: string }[] }, id: string) => d.clubs.find((c) => c.clubId === id),
}));

const clubPageModule = await import("@/app/[category]/clubs/[clubId]/page");
const { default: ClubPage } = clubPageModule;

const params = (category: string, clubId: string) =>
  ({ params: Promise.resolve({ category, clubId }) }) as never;

/** 節ごとの結果の表：[節, 対戦相手, スコア, 結果, 勝ち点, 順位]。未実施の行は「未実施の試合を表示」を押して出す（AC69） */
function matchRows() {
  const toggle = screen.queryByRole("button", { name: /^未実施の試合を表示/ });
  if (toggle) fireEvent.click(toggle);
  const table = within(screen.getByRole("region", { name: "節ごとの結果" })).getByRole("table");
  return within(table)
    .getAllByRole("row")
    .slice(1)
    .map((tr) => {
      const c = [...tr.querySelectorAll("td")].map((td) => td.textContent);
      return [Number(c[0]), c[3], c[4], c[5], c[6], c[7]];
    });
}

// AC7：/j1/clubs/{clubId} に、そのクラブの全試合が節の順に並び、各行に結果・累積勝ち点・順位が出る。
//      存在しない clubId を開くと 404
describe("AC7 クラブ詳細", () => {
  it("全試合が節の順に並び、結果・累積勝ち点・順位が出る（AA）", async () => {
    render(await ClubPage(params("j1", "j1aa")));
    expect(screen.getByRole("heading", { level: 1, name: "J1AA クラブ" })).toBeInTheDocument();
    // 手計算：第1節 2-0 勝(3点/1位)・第2節 1-0 勝(6点/1位)・第3節 0-0 分(7点/1位)・第4節 未実施
    expect(matchRows()).toEqual([
      [1, "J1BB クラブ", "2 - 0", "勝", "3", "1"],
      [2, "J1DD クラブ", "1 - 0", "勝", "6", "1"],
      [3, "J1CC クラブ", "0 - 0", "分", "7", "1"],
      [4, "J1BB クラブ", "—", "未実施", "—", "—"],
    ]);
  });

  it("負け・延期も正しく表示される（BB）", async () => {
    render(await ClubPage(params("j1", "j1bb")));
    // 第1節 0-2 負(0点/4位)・第2節 3-1 勝(3点/2位)・第3節 延期=未実施(その節終了時点は3点/2位)・第4節 未実施
    expect(matchRows()).toEqual([
      [1, "J1AA クラブ", "0 - 2", "負", "0", "4"],
      [2, "J1CC クラブ", "3 - 1", "勝", "3", "2"],
      [3, "J1DD クラブ", "—", "未実施", "3", "2"],
      [4, "J1AA クラブ", "—", "未実施", "—", "—"],
    ]);
  });

  it("現在の順位と勝ち点を表示し、対戦相手は相手の詳細ページへリンクする", async () => {
    render(await ClubPage(params("j1", "j1aa")));
    const summary = screen.getByRole("region", { name: "現在の成績" });
    // 「現在の順位」の項目の中で探す
    const rankItem = within(summary).getByText("現在の順位").parentElement!;
    expect(within(rankItem).getByText("1位")).toBeInTheDocument();
    expect(within(summary).getByText("7")).toBeInTheDocument();
    const links = within(screen.getByRole("region", { name: "節ごとの結果" })).getAllByRole("link", {
      name: "J1BB クラブ",
    });
    expect(links[0]).toHaveAttribute("href", "/j1/clubs/j1bb");
    expect(screen.getByRole("link", { name: /一覧へ戻る/ })).toHaveAttribute("href", "/j1");
  });

  it("存在しない clubId は 404", async () => {
    await expect(ClubPage(params("j1", "no-such-club"))).rejects.toThrow("NOT_FOUND");
  });

  it("HTTP でも 404 になるよう、生成済みのクラブ以外は描画しない（dynamicParams = false）", () => {
    // ストリーミング開始後の notFound() はステータス 200 になるため、
    // 未知の URL はビルド済みの範囲で 404 にする（next build + curl で 404 を確認済み）
    expect(clubPageModule.dynamicParams).toBe(false);
    const generated = clubPageModule.generateStaticParams();
    expect(generated).toContainEqual({ category: "j1", clubId: "j1aa" });
    expect(generated).not.toContainEqual({ category: "j1", clubId: "j2aa" });
    expect(generated).toHaveLength(12); // 3 カテゴリ × 4 クラブ
  });

  it("別カテゴリのクラブ ID や存在しないカテゴリも 404", async () => {
    await expect(ClubPage(params("j1", "j2aa"))).rejects.toThrow("NOT_FOUND");
    await expect(ClubPage(params("j9", "j1aa"))).rejects.toThrow("NOT_FOUND");
  });
});
