import { readFileSync } from "node:fs";
import path from "node:path";
import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { CategoryView } from "@/components/CategoryView";
import { HomeView } from "@/components/HomeView";
import { MatchSide } from "@/components/MatchSide";
import { darkModeColor } from "@/lib/color";
import { FAVORITES_KEY } from "@/lib/favorites";
import { dayMatches, matchDates } from "@/lib/home";
import type { Club, Match, SeasonData } from "@/lib/types";
import { seasonFor } from "./uiFixture";

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn() }), usePathname: () => "/j1" }));

const css = readFileSync(path.join(__dirname, "../app/globals.css"), "utf8");

/** 字下げなしの `selector {` から `}` までの宣言（ライト表示の指定） */
function block(selector: string): string {
  const start = css.indexOf(`\n${selector} {`);
  if (start < 0) throw new Error(`${selector} が globals.css に無い`);
  return css.slice(start, css.indexOf("}", start));
}

/** ダーク表示の @media の中（字下げされた指定）。直前の @media がダーク表示であることも確かめる */
function darkBlock(selector: string): string {
  // 設定のテーマ（AC102）のため、@media の中の指定は :where(:root:not([data-theme="light"])) で始まる
  const start = css.indexOf(`\n  :where(:root:not([data-theme="light"])) ${selector} {`);
  if (start < 0) throw new Error(`ダーク表示の ${selector} が globals.css に無い`);
  expect(css.slice(css.lastIndexOf("@media", start), start)).toMatch(/^@media \(prefers-color-scheme: dark\)/);
  return css.slice(start, css.indexOf("}", start));
}

const barVars = (bar: Element) => {
  const style = (bar as HTMLElement).style;
  return { club: style.getPropertyValue("--club"), dark: style.getPropertyValue("--club-dark") };
};

const expectBarOf = (bar: Element | null, c: Club) => {
  expect(bar).not.toBeNull();
  expect(bar).toHaveAttribute("aria-hidden");
  expect(barVars(bar!)).toEqual({ club: c.color, dark: darkModeColor(c.color) });
};

beforeEach(() => window.localStorage.clear());

describe("AC94 クラブカラーの縦棒", () => {
  it("順位表：全体・ホーム・アウェイ・直近 5 試合のどの表でも、クラブ名のリンクの前に縦棒が 1 つある", () => {
    const data = seasonFor("j1");
    const clubsById = new Map(data.clubs.map((c) => [c.clubId, c]));
    const { container } = render(<CategoryView data={data} section="standings" />);

    for (const name of ["全体", "ホーム", "アウェイ", "直近 5 試合"]) {
      fireEvent.click(screen.getByRole("tab", { name }));
      expect(screen.getByRole("tab", { name })).toHaveAttribute("aria-selected", "true");
      const rows = [...container.querySelectorAll<HTMLElement>(".standings tbody tr")];
      expect(rows).toHaveLength(data.clubs.length);
      for (const tr of rows) {
        const td = tr.querySelector("td.club-name")!;
        const bars = td.querySelectorAll(".club-bar");
        expect(bars).toHaveLength(1);
        expectBarOf(bars[0], clubsById.get(tr.dataset.clubId!)!);
        // 縦棒はクラブ名のリンクより前
        const link = td.querySelector("a")!;
        expect(bars[0].compareDocumentPosition(link) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
      }
    }
    expect(container.querySelectorAll(".swatch:not(label .swatch)")).toHaveLength(0);
  });

  it("節ごとの試合：ホームは名前のあと、アウェイは名前の前に縦棒がある", () => {
    const data = seasonFor("j1");
    const clubsById = new Map(data.clubs.map((c) => [c.clubId, c]));
    render(<CategoryView data={data} section="results" />);
    const region = screen.getByRole("region", { name: /^第\d+節の試合$/ });
    const sides = [...region.querySelectorAll<HTMLElement>(".match-side")];
    expect(sides.length).toBeGreaterThan(0);
    for (const side of sides) {
      const bars = side.querySelectorAll(".club-bar");
      expect(bars).toHaveLength(1);
      expectBarOf(bars[0], clubsById.get(side.dataset.clubId!)!);
      const text = side.querySelector(".match-side-text")!;
      const following = bars[0].compareDocumentPosition(text) & Node.DOCUMENT_POSITION_FOLLOWING;
      if (side.classList.contains("match-home")) expect(following).toBeFalsy();
      else expect(following).toBeTruthy();
      expect(side.querySelector(".swatch")).toBeNull();
    }
  });

  it("日程（ホームページの選んだ日の試合）：ホームは名前のあと、アウェイは名前の前に縦棒がある", () => {
    const base = seasonFor("j1");
    const m: Match = {
      matchId: "d-1",
      round: 10,
      kickoff: "2026-11-20T10:00:00Z",
      homeClubId: "j1aa",
      awayClubId: "j1bb",
      status: "scheduled",
      homeScore: null,
      awayScore: null,
    };
    const data: SeasonData = { ...base, matches: [...base.matches, m] };
    const clubsById = new Map(data.clubs.map((c) => [c.clubId, c]));
    const day = "2026-11-20";
    render(<HomeView today={day} selected={day} rows={dayMatches([data], day)} matchDates={matchDates([data])} />);
    const region = screen.getByRole("region", { name: /の試合$/ });
    const home = region.querySelector<HTMLElement>(".match-home")!;
    const away = region.querySelector<HTMLElement>(".match-away")!;
    for (const side of [home, away]) {
      expect(side.querySelectorAll(".club-bar")).toHaveLength(1);
      expectBarOf(side.querySelector(".club-bar"), clubsById.get(side.dataset.clubId!)!);
    }
    expect(home.lastElementChild).toHaveClass("club-bar");
    expect(away.firstElementChild).toHaveClass("club-bar");
    expect(region.querySelector(".swatch")).toBeNull();
  });

  it("データに無いクラブ（clubId を出す欄）には縦棒が無い", () => {
    const { container } = render(
      <>
        <MatchSide clubId="ghost" club={undefined} side="home" basePath="/j1" />
        <MatchSide clubId="ghost2" club={undefined} side="away" basePath="/j1" />
      </>,
    );
    expect(screen.getByRole("link", { name: "ghost" })).toBeInTheDocument();
    expect(container.querySelectorAll(".club-bar")).toHaveLength(0);
  });

  it("お気に入りの行・欄は背景だけで示し、左端の線は付けない", () => {
    window.localStorage.setItem(FAVORITES_KEY, JSON.stringify(["j1aa"]));
    // 順位表と節ごとの試合は別のページ（spec「画面 1：セクションのページ」）
    const standings = render(<CategoryView data={seasonFor("j1")} section="standings" />);
    expect(standings.container.querySelector('.standings tr[data-club-id="j1aa"]')).toHaveClass("favorite");
    standings.unmount();
    const { container } = render(<CategoryView data={seasonFor("j1")} section="results" />);
    const favSides = container.querySelectorAll('.match-side[data-club-id="j1aa"]');
    expect(favSides.length).toBeGreaterThan(0);
    for (const s of favSides) expect(s).toHaveClass("favorite-club");

    expect(css).not.toMatch(/tr\.favorite td:first-child\s*\{/);
    expect(css).not.toMatch(/\.next-round-club\.favorite-club\s*\{[^}]*box-shadow:\s*inset 3px/);
    expect(block(".next-round-club.favorite-club")).toContain(
      "background: color-mix(in srgb, var(--club) 12%, var(--bg))",
    );
    expect(darkBlock(".next-round-club.favorite-club")).toContain(
      "background: color-mix(in srgb, var(--club-dark) 12%, var(--bg))",
    );
  });

  it("globals.css：縦棒は幅 4px・高さ 1em・角丸 2px、ライトは --club、ダークは --club-dark", () => {
    const light = block(".club-bar");
    expect(light).toContain("width: 4px");
    expect(light).toContain("height: 1em");
    expect(light).toContain("border-radius: 2px");
    expect(light).toContain("background: var(--club)");
    expect(darkBlock(".club-bar")).toContain("background: var(--club-dark)");
  });
});
