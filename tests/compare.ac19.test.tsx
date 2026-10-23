import { fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { CategoryView } from "@/components/CategoryView";
import { ClubPageBody } from "@/components/ClubPageBody";
import { parseItems, type CompareItem } from "@/lib/compare";
import { computeStandings } from "@/lib/standings";
import type { SeasonData } from "@/lib/types";
import { match, season } from "./helpers";
import { seasonFor } from "./uiFixture";

const { replace } = vi.hoisted(() => ({ replace: vi.fn() }));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace }),
  notFound: vi.fn(() => {
    throw new Error("NOT_FOUND");
  }),
  redirect: vi.fn(),
}));

const DATA: Record<string, SeasonData> = {
  "2026-2027:j1": seasonFor("j1"),
  "2026-2027:j2": seasonFor("j2"),
  "2025:j2": { ...seasonFor("j2"), season: "2025" },
};

vi.mock("@/lib/data", () => ({
  getAnySeason: (s: string, c: string) => DATA[`${s}:${c}`],
}));

const { default: ComparePage } = await import("@/app/compare/page");

const open = async (items: string) =>
  render(await ComparePage({ searchParams: Promise.resolve({ items }) } as never));

const exists = (item: CompareItem) =>
  Boolean(DATA[`${item.season}:${item.category}`]?.clubs.some((c) => c.clubId === item.clubId));

beforeEach(() => {
  replace.mockClear();
});

// AC19：比較の項目の追加・削除と URL
describe("AC19 比較の項目の追加・削除と URL", () => {
  it("シーズン・カテゴリ・クラブを選んで「追加」すると、URL の items に足される（履歴は増やさない）", async () => {
    await open("2026-2027:j2:j2aa");
    const form = screen.getByRole("form", { name: "比較するクラブを追加" });

    fireEvent.change(within(form).getByRole("combobox", { name: "シーズン" }), { target: { value: "2025" } });
    fireEvent.change(within(form).getByRole("combobox", { name: "カテゴリ" }), { target: { value: "j2" } });
    fireEvent.change(within(form).getByRole("combobox", { name: "クラブ" }), { target: { value: "j2cc" } });
    fireEvent.click(within(form).getByRole("button", { name: "追加" }));

    expect(replace).toHaveBeenCalledWith("/compare?items=2026-2027:j2:j2aa,2025:j2:j2cc", { scroll: false });
  });

  it("クラブの候補は「{順位}位 {クラブ名}」で、消化済みの最大節の順位順に並ぶ", async () => {
    await open("");
    const form = screen.getByRole("form", { name: "比較するクラブを追加" });
    fireEvent.change(within(form).getByRole("combobox", { name: "カテゴリ" }), { target: { value: "j2" } });

    const data = DATA["2026-2027:j2"];
    const expected = computeStandings(data, 3).map(
      (r) => `${r.rank}位 ${data.clubs.find((c) => c.clubId === r.clubId)!.name}`,
    );
    const options = within(within(form).getByRole("combobox", { name: "クラブ" })).getAllByRole("option");
    expect(options.map((o) => o.textContent)).toEqual(expected);
  });

  it("同じ項目があるときは「追加」を押せない", async () => {
    await open("2026-2027:j1:j1aa");
    const form = screen.getByRole("form", { name: "比較するクラブを追加" });
    // 初期の選択は今季 J1 の 1 位。1 位のクラブを入れておく
    const first = (within(form).getByRole("combobox", { name: "クラブ" }) as HTMLSelectElement).value;
    expect(first).toBe("j1aa");
    expect(within(form).getByRole("button", { name: "追加" })).toBeDisabled();
  });

  it("項目が 6 つあるときは「追加」を押せない", async () => {
    await open(
      "2026-2027:j1:j1aa,2026-2027:j1:j1bb,2026-2027:j1:j1cc,2026-2027:j1:j1dd,2026-2027:j2:j2aa,2026-2027:j2:j2bb",
    );
    const form = screen.getByRole("form", { name: "比較するクラブを追加" });
    fireEvent.change(within(form).getByRole("combobox", { name: "シーズン" }), { target: { value: "2025" } });
    expect(within(form).getByRole("button", { name: "追加" })).toBeDisabled();
  });

  it("×で削除すると、その項目が URL から消える", async () => {
    await open("2026-2027:j2:j2aa,2025:j2:j2bb");
    fireEvent.click(screen.getByRole("button", { name: "J2BB クラブ 2025を削除" }));
    expect(replace).toHaveBeenCalledWith("/compare?items=2026-2027:j2:j2aa", { scroll: false });
  });

  it("グラフの種類を切り替えると view=rank が URL に入る", async () => {
    await open("2026-2027:j2:j2aa");
    fireEvent.click(screen.getByRole("tab", { name: "順位推移" }));
    expect(replace).toHaveBeenCalledWith("/compare?items=2026-2027:j2:j2aa&view=rank", { scroll: false });
  });

  it("items のデータの無い項目・重複・不正な形式・7 つめ以降は無視される", () => {
    const value = [
      "2026-2027:j2:j2aa",
      "2026-2027:j2:j2aa", // 重複
      "2019:j1:j1aa", // データの無いシーズン
      "2025:j2:nope", // データの無いクラブ
      "2025:j4:j2aa", // 知らないカテゴリ
      "garbage",
      "2025:j2:j2aa",
      "2025:j2:j2bb",
      "2025:j2:j2cc",
      "2025:j2:j2dd",
      "2026-2027:j1:j1aa",
      "2026-2027:j1:j1bb", // 7 つめ
    ].join(",");
    expect(parseItems(value, exists).map((i) => `${i.season}:${i.category}:${i.clubId}`)).toEqual([
      "2026-2027:j2:j2aa",
      "2025:j2:j2aa",
      "2025:j2:j2bb",
      "2025:j2:j2cc",
      "2025:j2:j2dd",
      "2026-2027:j1:j1aa",
    ]);
  });
});

describe("AC19 画面 1・3 からの入口", () => {
  it("画面 1 の「選択中のクラブを比較」は、選択中のクラブを順位順に項目にしたリンク", () => {
    const data = DATA["2026-2027:j2"];
    render(<CategoryView data={data} />);
    const order = computeStandings(data, 3).map((r) => `2026-2027:j2:${r.clubId}`);
    expect(screen.getByRole("link", { name: "選択中のクラブを比較" })).toHaveAttribute(
      "href",
      `/compare?items=${order.join(",")}`,
    );
  });

  it("選択が 0 クラブなら押せない", () => {
    render(<CategoryView data={DATA["2026-2027:j2"]} />);
    fireEvent.click(screen.getByRole("button", { name: "全解除" }));
    expect(screen.queryByRole("link", { name: "選択中のクラブを比較" })).toBeNull();
    expect(screen.getByText("選択中のクラブを比較")).toHaveAttribute("aria-disabled", "true");
  });

  it("選択が 7 クラブ以上なら押せず、「比較できるのは 6 クラブまでです」と添える", () => {
    const ids = ["a", "b", "c", "d", "e", "f", "g"];
    render(<CategoryView data={season(ids, [match(1, "a", "b", [1, 0])])} />);
    expect(screen.queryByRole("link", { name: "選択中のクラブを比較" })).toBeNull();
    expect(screen.getByText("比較できるのは 6 クラブまでです")).toBeInTheDocument();
  });

  it("画面 3 の「比較に追加」は /compare?items={season}:{category}:{clubId}", () => {
    const data = DATA["2025:j2"];
    render(<ClubPageBody data={data} club={data.clubs[0]} />);
    expect(screen.getByRole("link", { name: "比較に追加" })).toHaveAttribute("href", "/compare?items=2025:j2:j2aa");
  });
});
