import { render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ClubDetail } from "@/components/ClubDetail";
import { similarPastView, type SimilarPastView } from "@/lib/similarPast";
import type { SeasonData } from "@/lib/types";
import { club, match, season } from "./helpers";

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn() }) }));

const data = season(["x", "p"], [match(1, "x", "p", [1, 0])]);

const view = (over: Partial<SimilarPastView> = {}): SimilarPastView => ({
  round: 10,
  points: 18,
  seasons: ["2021", "2024", "2025"],
  clubs: [
    { season: "2021", clubId: "a", pointsAtRound: 20, finalRank: 3 },
    { season: "2024", clubId: "b", pointsAtRound: 16, finalRank: 7 },
    { season: "2025", clubId: "c", pointsAtRound: 18, finalRank: 12 },
  ],
  names: { "2021:a": "A クラブ", "2024:b": "B クラブ", "2025:c": "C クラブ" },
  ...over,
});

const region = () => screen.getByRole("region", { name: /だった過去のクラブ$/ });

describe("AC55 過去の似た勝ち点のクラブ（表示）", () => {
  it("見出し・件数と最終順位・一覧・比べたシーズンの注記が出る", () => {
    render(<ClubDetail data={data} club={club("x")} similar={view()} />);
    const r = region();
    expect(within(r).getByRole("heading", { level: 2 }).textContent).toBe("第10節で勝ち点 16〜20 だった過去のクラブ");
    expect(r.textContent).toContain("3クラブ　最終順位 平均 7.3位・最高 3位・最低 12位");
    const rows = within(r).getAllByRole("row").slice(1);
    expect(rows.map((row) => within(row).getAllByRole("cell").map((c) => c.textContent))).toEqual([
      ["2021", "A クラブ", "20", "3位"],
      ["2024", "B クラブ", "16", "7位"],
      ["2025", "C クラブ", "18", "12位"],
    ]);
    expect(within(r).getAllByRole("columnheader").map((h) => h.textContent)).toEqual([
      "シーズン",
      "クラブ",
      "第10節の勝ち点",
      "最終順位",
    ]);
    expect(within(r).getByRole("link", { name: "A クラブ" }).getAttribute("href")).toBe("/seasons/2021/j1/clubs/a");
    expect(r.textContent).toContain("J1・2クラブだった 2021・2024・2025 と比べています");
    expect(r.textContent).not.toMatch(/昇格|降格|残留|優勝/);
  });

  it("欄は要約（現在の成績）の直後・記録の上に置かれる", () => {
    render(<ClubDetail data={data} club={club("x")} similar={view()} />);
    const summary = screen.getByRole("region", { name: "現在の成績" });
    expect(summary.nextElementSibling).toBe(region());
    // 記録は、記録・相性・条件別を横に並べるまとまり（.club-panels）の先頭（AC72）
    const panels = region().nextElementSibling!;
    expect(panels).toHaveClass("club-panels");
    expect(panels.firstElementChild).toBe(screen.getByRole("region", { name: "記録" }));
  });

  it("P が 1 なら見出しの範囲は 0〜3", () => {
    render(<ClubDetail data={data} club={club("x")} similar={view({ round: 1, points: 1 })} />);
    expect(within(region()).getByRole("heading", { level: 2 }).textContent).toBe("第1節で勝ち点 0〜3 だった過去のクラブ");
  });

  it("該当 0 クラブなら「近い勝ち点だった過去のクラブはいません」（注記は出る）", () => {
    render(<ClubDetail data={data} club={club("x")} similar={view({ clubs: [], names: {} })} />);
    const r = region();
    expect(r.textContent).toContain("近い勝ち点だった過去のクラブはいません");
    expect(within(r).queryByRole("table")).toBeNull();
    expect(r.textContent).toContain("と比べています");
  });

  it("対象シーズン 0 個なら「比べられる過去のシーズンがありません」（一覧・注記は出ない）", () => {
    render(<ClubDetail data={data} club={club("x")} similar={view({ seasons: [], clubs: [], names: {} })} />);
    const r = region();
    expect(r.textContent).toContain("比べられる過去のシーズンがありません");
    expect(r.textContent).not.toContain("と比べています");
    expect(within(r).queryByRole("table")).toBeNull();
  });

  it("消化済みの試合が無いシーズンでは欄ごと出ない", () => {
    const empty = season(["x", "p"], [match(1, "x", "p")]);
    const v = similarPastView(empty, "x", [empty]);
    expect(v).toBeNull();
    render(<ClubDetail data={empty} club={club("x")} similar={v} />);
    expect(screen.queryByRole("region", { name: /だった過去のクラブ$/ })).toBeNull();
  });

  it("similarPastView は一覧のクラブ名を、そのシーズン・カテゴリのデータから引く", () => {
    const past: SeasonData = {
      ...season(["a", "s"], [match(1, "a", "s", [1, 0])]),
      season: "2025",
    };
    past.clubs[0] = { ...past.clubs[0], name: "鹿島アントラーズ" };
    const v = similarPastView(data, "x", [data, past])!;
    // x は 3 点（範囲 1〜5）。2025 の a は 3 点で入り、s は 0 点で入らない
    expect(v.clubs.map((c) => c.clubId)).toEqual(["a"]);
    expect(v.names["2025:a"]).toBe("鹿島アントラーズ");
  });
});
