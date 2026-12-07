import { readFileSync } from "node:fs";
import path from "node:path";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { CategoryView } from "@/components/CategoryView";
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

/** aa から見て 第11節 A 0–1 負 / 第12節 H 2–1 勝 */
const base = seasonFor("j1");
const data: SeasonData = {
  ...base,
  clubs: base.clubs.slice(0, 2).map((c, i) => ({ ...c, clubId: i === 0 ? "aa" : "bb" })),
  matches: [game(11, "bb", "aa", 1, 0), game(12, "aa", "bb", 2, 1)],
};
const bbName = data.clubs[1].name;

const row = (clubId: string) =>
  within(screen.getByRole("region", { name: /節終了時点/ }))
    .getAllByRole("row")
    .find((r) => r.getAttribute("data-club-id") === clubId)!;
const badges = (clubId: string) => within(within(row(clubId)).getByRole("group", { name: /^直近/ })).getAllByRole("button");

// AC154：順位表の直近 5 試合の吹き出し
describe("AC154 順位表の直近 5 試合の吹き出し", () => {
  it("各札はボタンで、読み上げ名は「{吹き出しの文} {勝/分/負}」", () => {
    render(<CategoryView data={data} section="standings" />);
    expect(badges("aa").map((b) => b.getAttribute("aria-label"))).toEqual([
      `第11節 A ${bbName} 0–1 負`,
      `第12節 H ${bbName} 2–1 勝`,
    ]);
  });

  it("ホバーで吹き出しが出て、外すと消える。フォーカスでも出る", () => {
    render(<CategoryView data={data} section="standings" />);
    const win = badges("aa")[1];
    fireEvent.mouseEnter(win);
    expect(screen.getByRole("tooltip")).toHaveTextContent(`第12節 H ${bbName} 2–1`);
    fireEvent.mouseLeave(win);
    expect(screen.queryByRole("tooltip")).toBeNull();
    fireEvent.focus(badges("aa")[0]);
    expect(screen.getByRole("tooltip")).toHaveTextContent(`第11節 A ${bbName} 0–1`);
  });

  it("タップで開き、もう一度タップ・Esc で閉じる", () => {
    render(<CategoryView data={data} section="standings" />);
    const win = badges("aa")[1];
    fireEvent.click(win);
    expect(screen.getByRole("tooltip")).toBeInTheDocument();
    fireEvent.click(win);
    expect(screen.queryByRole("tooltip")).toBeNull();
    fireEvent.click(win);
    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("tooltip")).toBeNull();
  });

  it("アウェイの表ではアウェイの試合の吹き出しになる", () => {
    render(<CategoryView data={data} section="standings" />);
    fireEvent.click(screen.getByRole("tab", { name: "アウェイ" }));
    expect(badges("aa").map((b) => b.getAttribute("aria-label"))).toEqual([`第11節 A ${bbName} 0–1 負`]);
  });
});

const css = () => readFileSync(path.join(process.cwd(), "app/globals.css"), "utf8");
const block = (selector: string) => {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\:]/g, "\\$&");
  return css().match(new RegExp(`(?:^|\\n)${escaped}\\s*\\{([^}]*)\\}`))?.[1] ?? "";
};

// AC155：直近 5 試合の札の見た目
describe("AC155 直近 5 試合の札の見た目", () => {
  it("角丸 6px・文字は var(--bg)・勝分負の背景は結果の色", () => {
    expect(block(".result-badge")).toMatch(/border-radius:\s*6px/);
    expect(block(".result-badge")).toMatch(/color:\s*var\(--bg\)/);
    expect(block(".result-badge-win")).toMatch(/background:\s*var\(--win\)/);
    expect(block(".result-badge-draw")).toMatch(/background:\s*var\(--draw\)/);
    expect(block(".result-badge-loss")).toMatch(/background:\s*var\(--loss\)/);
  });

  it("表の中の札は 22px、一番新しい札の下に 12px × 2px の線", () => {
    const compact = block(".recent-form-compact .result-badge");
    expect(compact).toMatch(/width:\s*22px/);
    expect(compact).toMatch(/height:\s*22px/);
    const latest = block(".recent-item:last-child .result-badge::after");
    expect(latest).toMatch(/width:\s*12px/);
    expect(latest).toMatch(/height:\s*2px/);
  });

  it("順位表の札は .recent-form-compact の中にある", () => {
    render(<CategoryView data={data} section="standings" />);
    expect(within(row("aa")).getByRole("group", { name: /^直近/ })).toHaveClass("recent-form-compact");
  });
});
