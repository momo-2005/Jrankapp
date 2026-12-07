import { readFileSync } from "node:fs";
import path from "node:path";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { CategoryView } from "@/components/CategoryView";
import { pointsPerGameLabel, recentFormByClub } from "@/lib/standings";
import type { Match, SeasonData } from "@/lib/types";
import { seasonFor } from "./uiFixture";

const game = (round: number, home: string, away: string, h: number, a: number): Match => ({
  matchId: `m${round}`,
  round,
  kickoff: `2026-08-${String(round * 2).padStart(2, "0")}T10:00:00Z`,
  homeClubId: home,
  awayClubId: away,
  status: "finished",
  homeScore: h,
  awayScore: a,
});

/**
 * aa と bb が 6 節続けて当たる。aa から見て（キックオフ順）
 *   第1節 H 勝 / 第2節 A 分 / 第3節 H 負 / 第4節 A 勝 / 第5節 H 勝 / 第6節 A 負
 * → aa は 6 試合 10 点、bb は 6 試合 7 点
 */
const base = seasonFor("j1");
const data: SeasonData = {
  ...base,
  clubs: base.clubs.slice(0, 2).map((c, i) => ({ ...c, clubId: i === 0 ? "aa" : "bb" })),
  matches: [
    game(1, "aa", "bb", 2, 0),
    game(2, "bb", "aa", 1, 1),
    game(3, "aa", "bb", 0, 1),
    game(4, "bb", "aa", 0, 3),
    game(5, "aa", "bb", 1, 0),
    game(6, "bb", "aa", 2, 1),
  ],
};

const row = (clubId: string) =>
  within(screen.getByRole("region", { name: /節終了時点/ }))
    .getAllByRole("row")
    .find((r) => r.getAttribute("data-club-id") === clubId)!;
const formOf = (clubId: string) => within(row(clubId)).getByRole("group", { name: /^直近/ });
const cells = (clubId: string) => [...row(clubId).querySelectorAll("td")].map((td) => td.textContent);

// AC45：順位表の追加の列（平均勝ち点・直近 5 試合）と横スクロール
describe("AC45 順位表の追加の列と横スクロール", () => {
  it("平均勝ち点は小数 2 桁、試合数 0 なら —", () => {
    expect(pointsPerGameLabel({ points: 28, played: 12 })).toBe("2.33");
    expect(pointsPerGameLabel({ points: 0, played: 0 })).toBe("—");
  });

  it("表の平均勝ち点：aa は 6 試合 10 点で 1.67、bb は 7 点で 1.17", () => {
    render(<CategoryView data={data} section="standings" />);
    // 列：順位 / 前節比 / クラブ / 勝ち点 / 試合 / 勝 / 分 / 負 / 得点 / 失点 / 得失点差 / 平均勝ち点 / 直近 5 試合
    expect(cells("aa")[3]).toBe("10");
    expect(cells("aa")[11]).toBe("1.67");
    expect(cells("bb")[11]).toBe("1.17");
  });

  it("直近 5 試合は、キックオフの遅い 5 試合を古い順に並べる（勝 分 負 勝 勝 負 → 分 負 勝 勝 負）", () => {
    const { container } = render(<CategoryView data={data} section="standings" />);
    expect(formOf("aa")).toHaveAccessibleName("直近5試合 分 負 勝 勝 負");
    expect(formOf("bb")).toHaveAccessibleName("直近5試合 分 勝 負 負 勝");
    const marks = [...row("aa").querySelectorAll(".result-badge")].map((m) => [m.textContent, m.className]);
    expect(marks).toEqual([
      ["分", "result-badge result-badge-draw"],
      ["負", "result-badge result-badge-loss"],
      ["勝", "result-badge result-badge-win"],
      ["勝", "result-badge result-badge-win"],
      ["負", "result-badge result-badge-loss"],
    ]);
    expect(container).toBeTruthy();
  });

  it("スライダーの節までの試合で数える（第 3 節なら 勝 分 負）", () => {
    render(<CategoryView data={data} section="standings" />);
    fireEvent.change(screen.getByRole("slider", { name: "表示する節" }), { target: { value: "3" } });
    expect(formOf("aa")).toHaveAccessibleName("直近3試合 勝 分 負");
  });

  it("種類をホームにするとホームの試合だけ、アウェイならアウェイの試合だけから選ぶ", () => {
    render(<CategoryView data={data} section="standings" />);
    fireEvent.click(screen.getByRole("tab", { name: "ホーム" }));
    expect(formOf("aa")).toHaveAccessibleName("直近3試合 勝 負 勝");
    fireEvent.click(screen.getByRole("tab", { name: "アウェイ" }));
    expect(formOf("aa")).toHaveAccessibleName("直近3試合 分 勝 負");
    fireEvent.click(screen.getByRole("tab", { name: "直近 5 試合" }));
    expect(formOf("aa")).toHaveAccessibleName("直近5試合 分 負 勝 勝 負");
  });

  it("同じキックオフの試合は matchId の大きい方を新しいとみなす", () => {
    const sameTime: SeasonData = {
      ...data,
      matches: [
        { ...game(1, "aa", "bb", 1, 0), matchId: "m-b", kickoff: "2026-08-01T10:00:00Z" },
        { ...game(1, "bb", "aa", 1, 1), matchId: "m-a", kickoff: "2026-08-01T10:00:00Z" },
      ],
    };
    expect(recentFormByClub(sameTime, 1).get("aa")).toEqual(["draw", "win"]);
  });

  it("試合が無ければ —", () => {
    expect(recentFormByClub(data, 0).get("aa")).toEqual([]);
  });

  it("どの列も隠す指定が無く、順位とクラブの列は左に固定される", () => {
    const { container } = render(<CategoryView data={data} section="standings" />);
    expect(container.querySelectorAll(".standings .hide-narrow")).toHaveLength(0);
    const ths = within(screen.getByRole("region", { name: /節終了時点/ })).getAllByRole("columnheader");
    expect(ths[0]).toHaveClass("sticky-rank");
    expect(ths[2]).toHaveClass("sticky-club");
    const tds = row("aa").querySelectorAll("td");
    expect(tds[0]).toHaveClass("sticky-rank");
    expect(tds[2]).toHaveClass("sticky-club");
    // 表は横スクロールの入れ物の中
    expect(container.querySelector(".table-scroll table")).not.toBeNull();

    const css = readFileSync(path.join(process.cwd(), "app/globals.css"), "utf8");
    expect(css).toMatch(/\.standings \.sticky-rank,\s*\.standings \.sticky-club\s*\{\s*position:\s*sticky;/);
  });
});
