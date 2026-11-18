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
const rows = () =>
  within(region())
    .getAllByRole("term")
    .map((dt) => `${dt.textContent} ${dt.nextElementSibling!.textContent}`);

describe("AC57 条件別の成績（表示）", () => {
  it("7 行がこの順に「{試合数}試合 {勝}勝{分}分{負}敗 1試合平均 {x.xx}点」で並ぶ", () => {
    render(<ClubDetail data={data} club={club("x")} situational={computeSituationalRecord(data, "x")} />);
    expect(rows()).toEqual([
      "中3日以下 2試合 0勝1分1敗 1試合平均 0.50点",
      "中4〜6日 1試合 1勝0分0敗 1試合平均 3.00点",
      "中7日以上 1試合 1勝0分0敗 1試合平均 3.00点",
      "平日 1試合 0勝0分1敗 1試合平均 0.00点",
      "土日 4試合 3勝1分0敗 1試合平均 2.50点",
      "デーゲーム（17時より前） 3試合 2勝1分0敗 1試合平均 2.33点",
      "ナイトゲーム（17時以降） 2試合 1勝0分1敗 1試合平均 1.50点",
    ]);
    expect(region().textContent).toContain("シーズン最初の試合は数えていません");
  });

  it("注記は間隔の 3 行（中3日以下〜中7日以上）のまとまりの直後にある", () => {
    render(<ClubDetail data={data} club={club("x")} situational={computeSituationalRecord(data, "x")} />);
    const rest = within(region()).getByLabelText("間隔");
    expect(within(rest).getAllByRole("term").map((t) => t.textContent)).toEqual(["中3日以下", "中4〜6日", "中7日以上"]);
    expect(rest.nextElementSibling!.textContent).toBe("シーズン最初の試合は数えていません");
  });

  it("上位・下位との相性の直後に置かれる", () => {
    render(<ClubDetail data={data} club={club("x")} situational={computeSituationalRecord(data, "x")} />);
    expect(screen.getByRole("region", { name: "上位・下位との相性" }).nextElementSibling).toBe(region());
  });

  it("0 試合の行は「試合なし」", () => {
    const one = season(["x", "p"], [at("2026-08-01T05:00:00Z", [1, 0])]);
    render(<ClubDetail data={one} club={club("x")} situational={computeSituationalRecord(one, "x")} />);
    expect(rows()).toEqual([
      "中3日以下 試合なし",
      "中4〜6日 試合なし",
      "中7日以上 試合なし",
      "平日 試合なし",
      "土日 1試合 1勝0分0敗 1試合平均 3.00点",
      "デーゲーム（17時より前） 1試合 1勝0分0敗 1試合平均 3.00点",
      "ナイトゲーム（17時以降） 試合なし",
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
