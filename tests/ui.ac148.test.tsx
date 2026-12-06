import { readFileSync } from "node:fs";
import path from "node:path";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ChartTooltip } from "@/components/ProgressChart";
import type { Category, Club, Match, SeasonData } from "@/lib/types";
import { URL_CHANGE } from "@/lib/urlSearch";

vi.mock("next/navigation", () => ({
  redirect: vi.fn(),
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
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
const { pastViewOf } = await import("@/lib/pastView");
const { computeRankLine, referenceSeasons } = await import("@/lib/rankLines");
const { computeProgress } = await import("@/lib/standings");
const { carriedQuery } = await import("@/lib/viewState");
const { categoryOgPath } = await import("@/lib/og");

const params = (p: Record<string, string>) => ({ params: Promise.resolve(p), searchParams: Promise.resolve({}) }) as never;

function openAt(url: string) {
  act(() => {
    window.history.replaceState(null, "", url);
    window.dispatchEvent(new Event(URL_CHANGE));
  });
}

const leaderOf = (data: SeasonData) => computeProgress(data).at(-1)!.find((r) => r.rank === 1)!.clubId;
const graphTabs = () => within(screen.getByRole("tablist", { name: "グラフの種類" })).getAllByRole("tab");
const endLabels = (c: HTMLElement) => [...c.querySelectorAll(".end-label")].map((e) => e.textContent);
const lineLabels = (c: HTMLElement) => [...c.querySelectorAll(".rank-line-label")].map((e) => e.textContent);

async function openCurrent(category: string, url: string) {
  window.history.replaceState(null, "", url);
  const view = render(await chartPage.default(params({ category })));
  openAt(url);
  return view;
}

beforeEach(() => {
  window.history.replaceState(null, "", "/j2");
  window.sessionStorage.clear();
});

// AC148：過去と比較
describe("AC148 過去と比較", () => {
  const j2 = CURRENT.j2;
  const leader = leaderOf(j2);

  it("タブは 勝ち点推移・順位推移・首位との差・過去と比較 の順で、「過去と比較」を押すと view=past が付く（clubs は無い）", async () => {
    await openCurrent("j2", "/j2");
    expect(graphTabs().map((t) => t.textContent)).toEqual(["勝ち点推移", "順位推移", "首位との差", "過去と比較"]);
    fireEvent.click(screen.getByRole("tab", { name: "過去と比較" }));
    expect(window.location.search).toBe("?view=past");
    expect(screen.getByRole("tab", { name: "過去と比較" })).toHaveAttribute("aria-selected", "true");
  });

  it("首位のクラブの線だけと、「自動昇格」「プレーオフ」の灰色の点線 2 本が出る。横軸の右端はラインの最後の節", async () => {
    const { container } = await openCurrent("j2", "/j2?view=past");
    expect(endLabels(container)).toEqual([leader.toUpperCase()]);
    expect(lineLabels(container)).toEqual(["自動昇格", "プレーオフ"]);
    const lines = [...container.querySelectorAll(".past-line .recharts-line-curve")];
    expect(lines).toHaveLength(2);
    for (const l of lines) expect(l.getAttribute("stroke-dasharray")).toBe("3 3");
    // 消化済みは 2 節、ラインは 5 節まで
    const xTicks = [...container.querySelectorAll(".recharts-xAxis-tick-labels .recharts-cartesian-axis-tick-value")];
    expect(xTicks.at(-1)!.textContent).toBe("5");
  });

  it("ラインの第 N 節の値は computeRankLine(j2・2位 / 6位, referenceSeasons(今季の J2, J2 の過去シーズン)) と一致する", () => {
    const view = pastViewOf(j2)!;
    const refs = referenceSeasons(j2, pastOf("j2"));
    expect(refs).toHaveLength(2);
    expect(view.lines.map((l) => l.rank)).toEqual([2, 6]);
    for (const line of view.lines) {
      expect(line.values).toEqual(computeRankLine({ category: "j2", rank: line.rank }, refs)!.values);
    }
    expect(view.seasons).toEqual(["2025", "2024"]);
  });

  it("グラフの下に説明文と、ラインも入れた比較ページへのリンクがある", async () => {
    const { container } = await openCurrent("j2", "/j2?view=past");
    const note = container.querySelector(".past-view-note")!;
    expect(note.textContent).toContain("点線は、過去のシーズン（2025・2024）に最終2・6位だったクラブの、節ごとの勝ち点の平均です。");
    expect(within(note as HTMLElement).getByRole("link", { name: "比較ページで、昨季のクラブやほかのリーグとも比べる" })).toHaveAttribute(
      "href",
      `/compare?items=2026-2027:j2:${leader}&lines=j2:2,j2:6`,
    );
    // 「選択中のクラブを比較」も同じリンク先
    expect(screen.getByRole("link", { name: "選択中のクラブを比較" })).toHaveAttribute(
      "href",
      `/compare?items=2026-2027:j2:${leader}&lines=j2:2,j2:6`,
    );
  });

  it("全選択で clubs が付いて全クラブ、勝ち点推移で clubs が消えて全クラブ、もう一度過去と比較で首位だけ", async () => {
    const { container } = await openCurrent("j2", "/j2?view=past");
    fireEvent.click(screen.getByRole("button", { name: "全選択" }));
    expect(new URLSearchParams(window.location.search).get("clubs")).toBe(j2.clubs.map((c) => c.clubId).join(","));
    expect(endLabels(container)).toHaveLength(6);

    fireEvent.click(screen.getByRole("tab", { name: "勝ち点推移" }));
    expect(window.location.search).toBe("");
    expect(endLabels(container)).toHaveLength(6);
    expect(lineLabels(container)).toEqual([]);

    fireEvent.click(screen.getByRole("tab", { name: "過去と比較" }));
    expect(window.location.search).toBe("?view=past");
    expect(endLabels(container)).toEqual([leader.toUpperCase()]);
  });

  it("/j1?view=past のラインは「優勝」の 1 本", async () => {
    const { container } = await openCurrent("j1", "/j1?view=past");
    expect(lineLabels(container)).toEqual(["優勝"]);
  });

  it("過去シーズン（/seasons/2025/j2）のタブは 3 つで、?view=past は勝ち点推移として出る", async () => {
    window.history.replaceState(null, "", "/seasons/2025/j2?view=past");
    const { container } = render(await pastSeasonPage.default(params({ season: "2025", category: "j2" })));
    openAt("/seasons/2025/j2?view=past");
    expect(graphTabs().map((t) => t.textContent)).toEqual(["勝ち点推移", "順位推移", "首位との差"]);
    expect(screen.getByRole("tab", { name: "勝ち点推移" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("figure", { name: "勝ち点推移" })).toBeInTheDocument();
    expect(lineLabels(container)).toEqual([]);
    expect(endLabels(container)).toHaveLength(6);
  });

  it("ツールチップは、クラブの行の後ろに「自動昇格ライン {値}」「プレーオフライン {値}」が小数 1 桁で出る", () => {
    const view = pastViewOf(j2)!;
    const progress = computeProgress(j2);
    const clubsById = new Map(j2.clubs.map((c) => [c.clubId, c]));
    const { container } = render(
      <ChartTooltip
        active
        label={2}
        payload={[{ dataKey: leader }]}
        progress={progress}
        clubsById={clubsById}
        highlightedClubId={null}
        mode="points"
        pastLines={view.lines}
      />,
    );
    expect(container.querySelectorAll(".chart-tooltip-list li")).toHaveLength(1);
    expect([...container.querySelectorAll(".chart-tooltip-lines li")].map((li) => li.textContent)).toEqual(
      view.lines.map((l) => `${l.label}${l.values[1]!.toFixed(1)}`),
    );
    expect(view.lines.map((l) => l.label)).toEqual(["自動昇格ライン", "プレーオフライン"]);
  });

  it("消化済みの最大節より後の節のツールチップは、ラインの行だけ", () => {
    const view = pastViewOf(j2)!;
    const { container } = render(
      <ChartTooltip
        active
        label={4}
        payload={[{ dataKey: view.lines[0].key }]}
        progress={computeProgress(j2)}
        clubsById={new Map(j2.clubs.map((c) => [c.clubId, c]))}
        highlightedClubId={null}
        mode="points"
        pastLines={view.lines}
      />,
    );
    expect(container.querySelector(".chart-tooltip-list")).toBeNull();
    expect(container.querySelectorAll(".chart-tooltip-lines li")).toHaveLength(2);
  });

  it("カテゴリタブのリンクに view=past が引き継がれる", async () => {
    await openCurrent("j2", "/j2?view=past");
    expect(carriedQuery("?view=past", "category")).toBe("?view=past");
    const nav = screen.getByRole("navigation", { name: "カテゴリ" });
    expect(within(nav).getByRole("link", { name: "J1" })).toHaveAttribute("href", "/j1?view=past");
  });

  it("categoryOgPath は view=past を入れず、clubs に首位の clubId を入れる", () => {
    expect(categoryOgPath(j2, { view: "past" })).toBe(`/og?page=category&season=2026-2027&category=j2&clubs=${leader}`);
  });

  it("globals.css の max-width: 639px の中で .progress .tabs .tab の左右の余白が 8px", () => {
    const css = readFileSync(path.join(process.cwd(), "app/globals.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
    const narrow = [...css.matchAll(/@media \(max-width: 639px\) \{((?:[^{}]*\{[^}]*\})*[^{}]*)\}/g)].map((m) => m[1]).join("\n");
    const rule = [...narrow.matchAll(/([^{}]+)\{([^}]*)\}/g)].find((m) => m[1].trim() === ".progress .tabs .tab")?.[2] ?? "";
    expect(rule).toMatch(/padding-left:\s*8px;/);
    expect(rule).toMatch(/padding-right:\s*8px;/);
  });
});
