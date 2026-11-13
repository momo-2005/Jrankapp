import { render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { SeasonData } from "@/lib/types";
import { match, season } from "./helpers";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: vi.fn() }),
  notFound: vi.fn(() => {
    throw new Error("NOT_FOUND");
  }),
  redirect: vi.fn(),
}));

const DATA: Record<string, SeasonData> = {
  "2026-2027:j1": season(["aa", "kashima"], [match(1, "aa", "kashima", [1, 0])]),
  "2026-2027:j2": season(["j2x", "j2y"], [match(1, "j2x", "j2y", [0, 1])], "j2"),
};

vi.mock("@/lib/data", () => ({
  getAnySeason: (s: string, c: string) => DATA[`${s}:${c}`],
  getSeason: (c: string) => DATA[`2026-2027:${c}`],
  getPastSeasonsOf: () => [],
  getPastSeason: () => undefined,
}));

const { default: ComparePage } = await import("@/app/compare/page");

const open = async (query: Record<string, string>) =>
  render(await ComparePage({ searchParams: Promise.resolve(query) } as never));

const intro = () => screen.queryByRole("region", { name: "比較ページの使い方" });

const LEAD =
  "シーズンやカテゴリをまたいで、最大 6 クラブの勝ち点・順位の推移を 1 つのグラフに重ねて比べられます。今季と過去のシーズンや、過去の昇格・優勝ラインとも比べられます。";

// AC50：比較ページのはじめての人向けの案内
describe("AC50 比較ページのはじめての人向けの案内", () => {
  it("項目なしで開くと、追加フォームより上に説明文が出て、空の案内文も残る", async () => {
    await open({});
    const region = intro()!;
    expect(region).toBeInTheDocument();
    expect(region).toHaveTextContent(LEAD);

    const form = screen.getByRole("form", { name: "比較するクラブを追加" });
    expect(region.compareDocumentPosition(form) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(screen.getByText("比較するクラブを追加してください")).toBeInTheDocument();
  });

  it("案内の中にリンク（例）は無く、説明文だけ", async () => {
    await open({});
    const region = intro()!;
    expect(within(region).queryAllByRole("link")).toHaveLength(0);
    expect(within(region).queryAllByRole("heading")).toHaveLength(0);
    expect(region.textContent?.trim()).toBe(LEAD);
  });

  it("クラブの項目が 1 つ以上あると案内は出ない", async () => {
    await open({ items: "2026-2027:j1:kashima" });
    expect(intro()).toBeNull();
  });

  it("順位ラインだけのときは案内が出る", async () => {
    await open({ lines: "j2:2" });
    expect(intro()).toBeInTheDocument();
  });
});
