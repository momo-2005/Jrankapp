import { render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ClubDetail } from "@/components/ClubDetail";
import { ClubPageBody } from "@/components/ClubPageBody";
import { computeSituationalRecord } from "@/lib/situational";
import type { Match } from "@/lib/types";
import { club, match, season } from "./helpers";

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn() }), usePathname: () => "/j1/clubs/x" }));

const at = (kickoffUtc: string, score?: [number, number], status?: Match["status"]): Match => ({
  ...match(1, "x", "p", score, status),
  kickoff: kickoffUtc,
});

// AC56 と同じ 5 試合（2026-08-01 は土曜）
const data = season(["x", "p"], [
  at("2026-08-01T05:00:00Z", [1, 0]),
  at("2026-08-05T10:00:00Z", [0, 2]),
  at("2026-08-09T06:00:00Z", [1, 1]),
  at("2026-08-16T09:00:00Z", [2, 1]),
  at("2026-08-29T04:00:00Z", [3, 0]),
]);

const region = () => screen.getByRole("region", { name: "条件別の成績" });
/** 表の各行（行見出し・試合・勝分負・1試合平均）を「 | 」でつなぐ（行の形は AC153） */
const rows = () =>
  [...region().querySelectorAll("th[scope=\"row\"]")]
    .map((th) => [...th.parentElement!.children].map((cell) => cell.textContent).join(" | "));

describe("AC57 条件別の成績（表示）", () => {
  it("7 行がこの順に 行見出し・試合・勝分負・1試合平均 で並ぶ", () => {
    render(<ClubDetail data={data} club={club("x")} situational={computeSituationalRecord(data, "x")} />);
    expect(rows()).toEqual([
      "中3日以下 | 2 | 0勝1分1敗 | 0.50",
      "中4〜6日 | 1 | 1勝0分0敗 | 3.00",
      "中7日以上 | 1 | 1勝0分0敗 | 3.00",
      "平日 | 1 | 0勝0分1敗 | 0.00",
      "土日 | 4 | 3勝1分0敗 | 2.50",
      "デーゲーム（17時より前） | 3 | 2勝1分0敗 | 2.33",
      "ナイトゲーム（17時以降） | 2 | 1勝0分1敗 | 1.50",
    ]);
    expect(region().textContent).toContain("間隔はシーズン最初の試合を数えていません");
  });

  it("注記「間隔はシーズン最初の試合を数えていません」は表の直後にある", () => {
    render(<ClubDetail data={data} club={club("x")} situational={computeSituationalRecord(data, "x")} />);
    const table = within(region()).getByRole("table");
    expect(table.nextElementSibling!.textContent).toBe("間隔はシーズン最初の試合を数えていません");
  });

  it("上位・下位との相性の直後に置かれる", () => {
    render(<ClubDetail data={data} club={club("x")} situational={computeSituationalRecord(data, "x")} />);
    expect(screen.getByRole("region", { name: "上位・下位との相性" }).nextElementSibling).toBe(region());
  });

  it("0 試合の行は「試合なし」", () => {
    const one = season(["x", "p"], [at("2026-08-01T05:00:00Z", [1, 0])]);
    render(<ClubDetail data={one} club={club("x")} situational={computeSituationalRecord(one, "x")} />);
    expect(rows()).toEqual([
      "中3日以下 | 試合なし",
      "中4〜6日 | 試合なし",
      "中7日以上 | 試合なし",
      "平日 | 試合なし",
      "土日 | 1 | 1勝0分0敗 | 3.00",
      "デーゲーム（17時より前） | 1 | 1勝0分0敗 | 3.00",
      "ナイトゲーム（17時以降） | 試合なし",
    ]);
  });

  it("画面 3（ClubPageBody）でもサーバー側で計算されて出る。消化済みの試合が無いシーズンでは欄ごと出ない", () => {
    const { unmount } = render(<ClubPageBody data={data} club={club("x")} />);
    expect(region()).toBeTruthy();
    unmount();
    const empty = season(["x", "p"], [at("2026-08-01T05:00:00Z")]);
    render(<ClubPageBody data={empty} club={club("x")} />);
    expect(screen.queryByRole("region", { name: "条件別の成績" })).toBeNull();
  });
});
