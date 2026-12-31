import { readFileSync } from "node:fs";
import path from "node:path";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Category, Club, Match, SeasonData } from "@/lib/types";
import { URL_CHANGE } from "@/lib/urlSearch";
import { narrowRules } from "./mobileCss";


const { replace } = vi.hoisted(() => ({ replace: vi.fn() }));
vi.mock("next/navigation", () => ({
  redirect: vi.fn(),
  useRouter: () => ({ push: vi.fn(), replace }),
  usePathname: () => "/j2",
  notFound: vi.fn(() => {
    throw new Error("NOT_FOUND");
  }),
}));

/**
 * 6 クラブの総当たり（5 節）。finishedRounds 節までを終わったことにする。
 * 得点はシーズンごとにずらして、順位がシーズンで変わるようにする
 */
function makeSeason(season: string, category: Category, finishedRounds: number, seed: number): SeasonData {
  const ids = ["a", "b", "c", "d", "e", "f"].map((x) => `${category}${x}`);
  const clubs: Club[] = ids.map((id, i) => ({
    clubId: id,
    sourceTeamId: `src-${id}`,
    category,
    name: `${id.toUpperCase()} クラブ`,
    shortName: id.toUpperCase(),
    color: ["#B71940", "#0F4FA8", "#00A040", "#F39800", "#7A3E9D", "#222222"][i],
  }));
  const matches: Match[] = [];
  // 円順列で 5 節の組み合わせを作る
  const rot = [...ids];
  for (let round = 1; round <= 5; round++) {
    for (let k = 0; k < 3; k++) {
      const home = rot[k];
      const away = rot[5 - k];
      const done = round <= finishedRounds;
      matches.push({
        matchId: `${season}-${category}-${round}-${k}`,
        round,
        kickoff: `2026-08-${String(round * 5).padStart(2, "0")}T10:00:00Z`,
        homeClubId: home,
        awayClubId: away,
        status: done ? "finished" : "scheduled",
        homeScore: done ? (ids.indexOf(home) * seed + round) % 4 : null,
        awayScore: done ? (ids.indexOf(away) + seed * round) % 3 : null,
      });
    }
    rot.splice(1, 0, rot.pop()!);
  }
  return { season, category, totalRounds: 5, updatedAt: "2026-10-21T21:00:00.000Z", clubs, matches };
}

const CURRENT: Record<string, SeasonData> = {
  j1: makeSeason("2026-2027", "j1", 2, 1),
  j2: makeSeason("2026-2027", "j2", 2, 1),
  j3: makeSeason("2026-2027", "j3", 2, 1),
};
const PAST: Record<string, Partial<Record<string, SeasonData>>> = {
  "2025": { j1: makeSeason("2025", "j1", 5, 2), j2: makeSeason("2025", "j2", 5, 2) },
  "2024": { j1: makeSeason("2024", "j1", 5, 3), j2: makeSeason("2024", "j2", 5, 3) },
};
const pastOf = (category: string) =>
  ["2025", "2024"].flatMap((s) => (PAST[s]?.[category] ? [PAST[s][category]!] : []));

vi.mock("@/lib/data", () => ({
  isCategory: (v: string) => v === "j1" || v === "j2" || v === "j3",
  getSeason: (c: string) => CURRENT[c],
  getPastSeason: (s: string, c: string) => PAST[s]?.[c],
  getPastSeasonsOf: (c: string) => pastOf(c),
  getAnySeason: (s: string, c: string) => (s === "2026-2027" ? CURRENT[c] : PAST[s]?.[c]),
}));


const chartPage = await import("@/app/[category]/page");
const pastSeasonPage = await import("@/app/seasons/[season]/[category]/page");

const params = (p: Record<string, string>, query: Record<string, string> = {}) =>
  ({ params: Promise.resolve(p), searchParams: Promise.resolve(query) }) as never;

/** /{category}?… を開く（サーバーにはクエリを渡し、ブラウザでは URL を読み直す） */
async function openCurrent(category: string, url: string) {
  window.history.replaceState(null, "", url);
  const query = Object.fromEntries(new URL(url, "http://localhost").searchParams);
  const view = render(await chartPage.default(params({ category }, query)));
  act(() => {
    window.history.replaceState(null, "", url);
    window.dispatchEvent(new Event(URL_CHANGE));
  });
  return view;
}

const modeSelect = () => screen.getByRole("combobox", { name: "グラフの種類" }) as HTMLSelectElement;
const options = () => [...modeSelect().options].map((o) => o.textContent);
const css = readFileSync(path.join(process.cwd(), "app/globals.css"), "utf8");

beforeEach(() => {
  window.history.replaceState(null, "", "/j2");
  window.sessionStorage.clear();
  replace.mockClear();
});

// AC162：グラフの種類のプルダウン（spec「全画面共通：スマホの画面」のフェーズ 1）
describe("AC162 グラフの種類のプルダウン", () => {
  it("現行シーズンの /j2 では 4 つの選択肢で、初めは「勝ち点推移」", async () => {
    await openCurrent("j2", "/j2");
    expect(options()).toEqual(["勝ち点推移", "順位推移", "首位との差", "過去と比較"]);
    expect(modeSelect().value).toBe("points");
  });

  it("過去シーズン /seasons/2025/j2 では「過去と比較」が無い 3 つ", async () => {
    window.history.replaceState(null, "", "/seasons/2025/j2");
    render(await pastSeasonPage.default(params({ season: "2025", category: "j2" })));
    expect(options()).toEqual(["勝ち点推移", "順位推移", "首位との差"]);
  });

  it("?view=rank で開くと「順位推移」が選ばれていて、タブも同じ", async () => {
    await openCurrent("j2", "/j2?view=rank");
    expect(modeSelect().value).toBe("rank");
    expect(screen.getByRole("tab", { name: "順位推移" })).toHaveAttribute("aria-selected", "true");
  });

  it("「首位との差」を選ぶとタブを押したときと同じく view=gap になり、タブの選択も変わる", async () => {
    await openCurrent("j2", "/j2");
    fireEvent.change(modeSelect(), { target: { value: "gap" } });
    expect(window.location.search).toBe("?view=gap");
    expect(screen.getByRole("tab", { name: "首位との差" })).toHaveAttribute("aria-selected", "true");
    expect(modeSelect().value).toBe("gap");
  });

  it("「過去と比較」を選ぶと view=past（タブと同じ切り替え）で、プルダウンは残る", async () => {
    await openCurrent("j2", "/j2?clubs=j2a");
    fireEvent.change(modeSelect(), { target: { value: "past" } });
    expect(window.location.search).toBe("?view=past");
    expect(modeSelect().value).toBe("past");
  });

  it("globals.css：広い画面ではプルダウンを隠し、max-width: 759px の中ではタブを隠してプルダウンを 1rem・高さ 44px 以上で出す", () => {
    const plain = css.replace(/\/\*[\s\S]*?\*\//g, "");
    expect(plain).toMatch(/\n\.progress-controls \{\s*display: none;\s*\}/);
    const rules = narrowRules(css);
    expect(rules.get('.progress > .tabs[role="tablist"]')).toMatch(/display:\s*none/);
    expect(rules.get(".progress-controls")).toMatch(/display:\s*flex/);
    expect(rules.get(".progress-mode-select")).toMatch(/font-size:\s*1rem/);
    expect(rules.get(".progress-mode-select")).toMatch(/min-height:\s*44px/);
  });
});

// AC167（過去と比較）：「過去と比較」では「クラブを選ぶ」ボタンもパネルも無い
describe("AC167 クラブを選ぶパネル（過去と比較）", () => {
  it("760px 未満の /j2?view=past には「クラブを選ぶ」が無く、/j2 にはある", async () => {
    const { NARROW_QUERY } = await import("@/lib/media");
    vi.stubGlobal(
      "matchMedia",
      vi.fn((query: string) => ({ matches: query === NARROW_QUERY, media: query, addEventListener: vi.fn(), removeEventListener: vi.fn() })),
    );
    const view = await openCurrent("j2", "/j2?view=past");
    expect(screen.queryByRole("button", { name: /^クラブを選ぶ / })).toBeNull();
    view.unmount();
    await openCurrent("j2", "/j2");
    expect(screen.getByRole("button", { name: /^クラブを選ぶ / })).toBeTruthy();
    vi.unstubAllGlobals();
  });
});
