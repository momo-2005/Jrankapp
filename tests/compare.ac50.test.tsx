import { render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { SeasonData } from "@/lib/types";
import { match, season } from "./helpers";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: vi.fn() }),
  notFound: vi.fn(() => {
    throw new Error("NOT_FOUND");
  }),
  redirect: vi.fn(),
}));

const at = (data: SeasonData, s: string): SeasonData => ({ ...data, season: s });

/** 標準のデータ：今季 J1 は bb が首位、2025 J1 は cc が優勝、今季 J2 は j2y が首位 */
function standard(): Record<string, SeasonData> {
  return {
    // 第 1 節：bb 3-0 kashima、aa 1-1 dd（クラブ名の順では kashima が先頭になるので、順位で選んでいることが分かる）
    "2026-2027:j1": season(["aa", "bb", "dd", "kashima"], [match(1, "bb", "kashima", [3, 0]), match(1, "aa", "dd", [1, 1])]),
    "2025:j1": at(season(["kashima", "cc"], [match(1, "kashima", "cc", [0, 2])]), "2025"),
    "2026-2027:j2": season(["j2x", "j2y"], [match(1, "j2x", "j2y", [0, 1])], "j2"),
  };
}

const state = vi.hoisted(() => ({ data: {} as Record<string, SeasonData> }));

vi.mock("@/lib/data", () => ({
  getAnySeason: (s: string, c: string) => state.data[`${s}:${c}`],
  getSeason: (c: string) => state.data[`2026-2027:${c}`],
  getPastSeasonsOf: () => [],
  getPastSeason: () => undefined,
}));

const { buildExamples } = await import("@/lib/compareData");
const { default: ComparePage } = await import("@/app/compare/page");

const open = async (query: Record<string, string>) =>
  render(await ComparePage({ searchParams: Promise.resolve(query) } as never));

const intro = () => screen.queryByRole("region", { name: "比較ページの使い方" });

beforeEach(() => {
  state.data = standard();
});

// AC50：比較ページのはじめての人向けの案内
describe("AC50 例の文言・リンク先・順", () => {
  it("仕様の表の 3 つが表の順に、首位・優勝は消化済みの最大節の終了時点の 1 位で出る", () => {
    expect(buildExamples()).toEqual([
      {
        label: "kashima FCの今季と 2025 年",
        href: "/compare?items=2026-2027:j1:kashima,2025:j1:kashima",
      },
      {
        label: "今季 J2 首位のj2y FCと J2 自動昇格ライン",
        href: "/compare?items=2026-2027:j2:j2y&lines=j2:2",
      },
      {
        label: "今季 J1 首位のbb FCと 2025 年 J1 優勝のcc FC",
        href: "/compare?items=2026-2027:j1:bb,2025:j1:cc",
      },
    ]);
  });

  it("鹿島のいないシーズンがあると、鹿島の例は出ない", () => {
    state.data["2025:j1"] = at(season(["cc", "ee"], [match(1, "cc", "ee", [2, 0])]), "2025");
    const labels = buildExamples().map((e) => e.label);
    expect(labels.some((l) => l.includes("kashima"))).toBe(false);
    expect(labels).toHaveLength(2);
  });

  it("今季 J2 の消化済みの試合が無いと、J2 首位の例は出ない", () => {
    state.data["2026-2027:j2"] = season(["j2x", "j2y"], [match(1, "j2x", "j2y")], "j2");
    expect(buildExamples().map((e) => e.label)).toEqual([
      "kashima FCの今季と 2025 年",
      "今季 J1 首位のbb FCと 2025 年 J1 優勝のcc FC",
    ]);
  });

  it("2025 年 J1 のデータが無いと、鹿島の例も優勝クラブの例も出ない", () => {
    delete state.data["2025:j1"];
    expect(buildExamples().map((e) => e.label)).toEqual(["今季 J2 首位のj2y FCと J2 自動昇格ライン"]);
  });
});

describe("AC50 比較ページの案内の表示", () => {
  it("項目なしで開くと、追加フォームより上に説明文と例の見出し・リンクが出て、空の案内文も残る", async () => {
    await open({});
    const region = intro()!;
    expect(region).toBeInTheDocument();
    expect(region).toHaveTextContent(
      "シーズンやカテゴリをまたいで、最大 6 クラブの勝ち点・順位の推移を 1 つのグラフに重ねて比べられます。",
    );
    expect(within(region).getByRole("heading", { name: "例（押すとすぐ比較できます）" })).toBeInTheDocument();
    const links = within(region).getAllByRole("link");
    expect(links.map((a) => [a.textContent, a.getAttribute("href")])).toEqual(
      buildExamples().map((e) => [e.label, e.href]),
    );

    const form = screen.getByRole("form", { name: "比較するクラブを追加" });
    expect(region.compareDocumentPosition(form) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(screen.getByText("比較するクラブを追加してください")).toBeInTheDocument();
  });

  it("クラブの項目が 1 つ以上あると案内は出ない", async () => {
    await open({ items: "2026-2027:j1:kashima" });
    expect(intro()).toBeNull();
  });

  it("順位ラインだけのときは案内が出る", async () => {
    await open({ lines: "j2:2" });
    expect(intro()).toBeInTheDocument();
  });

  it("例が 1 つも無いときは、説明文だけが出て例の見出しは出ない", async () => {
    state.data = {};
    await open({});
    expect(intro()).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "例（押すとすぐ比較できます）" })).toBeNull();
  });
});
