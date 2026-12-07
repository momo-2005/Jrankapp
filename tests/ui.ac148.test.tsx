import { readFileSync } from "node:fs";
import path from "node:path";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { CompareTooltip } from "@/components/CompareChart";
import type { Category, Club, Match, SeasonData } from "@/lib/types";
import { URL_CHANGE } from "@/lib/urlSearch";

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
const { pastViewOf } = await import("@/lib/pastView");
const { computeRankLine, referenceSeasons } = await import("@/lib/rankLines");
const { computeProgress } = await import("@/lib/standings");
const { buildSeries, datasetKey } = await import("@/lib/compare");
const { carriedQuery } = await import("@/lib/viewState");
const { parsePastItems, pastViewQuery } = await import("@/lib/pastItems");
const { categoryOgPath } = await import("@/lib/og");

const params = (p: Record<string, string>, query: Record<string, string> = {}) =>
  ({ params: Promise.resolve(p), searchParams: Promise.resolve(query) }) as never;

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
const itemRows = (c: HTMLElement) => [...c.querySelectorAll(".compare-items li a")].map((e) => e.textContent);

/** /{category}?… を開く（サーバーにはクエリを渡し、ブラウザでは URL を読み直す） */
async function openCurrent(category: string, url: string) {
  window.history.replaceState(null, "", url);
  const query = Object.fromEntries(new URL(url, "http://localhost").searchParams);
  const view = render(await chartPage.default(params({ category }, query)));
  openAt(url);
  return view;
}

beforeEach(() => {
  window.history.replaceState(null, "", "/j2");
  window.sessionStorage.clear();
  replace.mockClear();
});

const j2 = CURRENT.j2;
const leader = leaderOf(j2);
const leaderClub = j2.clubs.find((c) => c.clubId === leader)!;
const LINES = "&lines=j2:2,j2:6";

// AC148：過去と比較
describe("AC148 過去と比較", () => {
  it("タブは 勝ち点推移・順位推移・首位との差・過去と比較 の順で、「過去と比較」を押すと view=past が付く（items は無い）", async () => {
    await openCurrent("j2", "/j2");
    expect(graphTabs().map((t) => t.textContent)).toEqual(["勝ち点推移", "順位推移", "首位との差", "過去と比較"]);
    fireEvent.click(screen.getByRole("tab", { name: "過去と比較" }));
    expect(window.location.search).toBe("?view=past");
    expect(screen.getByRole("tab", { name: "過去と比較" })).toHaveAttribute("aria-selected", "true");
  });

  it("首位の線だけ（右端ラベル「{略称} 2026–27」）と、「自動昇格」「プレーオフ」の灰色の点線 2 本が出る。横軸の右端はラインの最後の節", async () => {
    const { container } = await openCurrent("j2", "/j2?view=past");
    expect(endLabels(container)).toEqual([`${leaderClub.shortName} 2026–27`]);
    expect(lineLabels(container)).toEqual(["自動昇格", "プレーオフ"]);
    const lines = [...container.querySelectorAll(".rank-line .recharts-line-curve")];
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

  it("グラフの下に説明文と、項目とラインを入れた比較ページへのリンクがあり、クラブ選択パネルは無い", async () => {
    const { container } = await openCurrent("j2", "/j2?view=past");
    const note = container.querySelector(".past-view-note")!;
    expect(note.textContent).toContain("点線は、過去のシーズン（2025・2024）に最終2・6位だったクラブの、節ごとの勝ち点の平均です。");
    const href = `/compare?items=2026-2027:j2:${leader}${LINES}`;
    expect(within(note as HTMLElement).getByRole("link", { name: "比較ページで、ほかのリーグや優勝・残留ラインとも比べる" })).toHaveAttribute("href", href);
    expect(screen.getByRole("link", { name: "選択中のクラブを比較" })).toHaveAttribute("href", href);
    expect(screen.queryByRole("button", { name: "全選択" })).toBeNull();
  });

  it("「勝ち点推移」に切り替えると view・items が消えて全クラブ、もう一度「過去と比較」で首位だけに戻る", async () => {
    const { container } = await openCurrent("j2", `/j2?view=past&items=2026-2027:j2:${leader},2025:j2:j2b`);
    fireEvent.click(screen.getByRole("tab", { name: "勝ち点推移" }));
    expect(window.location.search).toBe("");
    expect(endLabels(container)).toHaveLength(6);
    expect(lineLabels(container)).toEqual([]);

    fireEvent.click(screen.getByRole("tab", { name: "過去と比較" }));
    expect(window.location.search).toBe("?view=past");
    expect(itemRows(container)).toEqual([`${leaderClub.name} 2026–27 J2`]);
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
    expect(lineLabels(container)).toEqual([]);
    expect(endLabels(container)).toHaveLength(6);
  });

  it("ツールチップは、項目の行の後ろに「自動昇格ライン {値}」「プレーオフライン {値}」が小数 1 桁で出る", () => {
    const view = pastViewOf(j2)!;
    const series = buildSeries(
      [{ season: "2026-2027", category: "j2", clubId: leader }],
      { [datasetKey("2026-2027", "j2")]: j2 },
      () => computeProgress(j2),
    );
    const { container } = render(<CompareTooltip series={series} rankLines={view.lines} round={2} />);
    expect(container.querySelectorAll(".chart-tooltip-list li")).toHaveLength(1);
    expect([...container.querySelectorAll(".chart-tooltip-lines li")].map((li) => li.textContent)).toEqual(
      view.lines.map((l) => `${l.name}${l.values[1]!.toFixed(1)}`),
    );
    expect(view.lines.map((l) => l.name)).toEqual(["自動昇格ライン", "プレーオフライン"]);
  });

  it("消化済みの最大節より後の節のツールチップは、ラインの行だけ", () => {
    const view = pastViewOf(j2)!;
    const series = buildSeries(
      [{ season: "2026-2027", category: "j2", clubId: leader }],
      { [datasetKey("2026-2027", "j2")]: j2 },
      () => computeProgress(j2),
    );
    const { container } = render(<CompareTooltip series={series} rankLines={view.lines} round={4} />);
    expect(container.querySelector(".chart-tooltip-list")).toBeNull();
    expect(container.querySelectorAll(".chart-tooltip-lines li")).toHaveLength(2);
  });

  it("カテゴリタブのリンクに view=past が引き継がれる", async () => {
    await openCurrent("j2", "/j2?view=past");
    expect(carriedQuery("?view=past", "category")).toBe("?view=past");
    const nav = screen.getByRole("navigation", { name: "カテゴリ" });
    expect(within(nav).getByRole("link", { name: "J1" })).toHaveAttribute("href", "/j1?view=past");
  });

  it("categoryOgPath は view=past のとき view・clubs を入れない", () => {
    expect(categoryOgPath(j2, { view: "past", items: "2025:j2:j2b" })).toBe("/og?page=category&season=2026-2027&category=j2");
    expect(categoryOgPath(j2, { view: "past", clubs: "j2a,j2b" })).toBe("/og?page=category&season=2026-2027&category=j2");
  });

  it("globals.css の max-width: 639px の中で .progress .tabs .tab の左右の余白が 8px", () => {
    const css = readFileSync(path.join(process.cwd(), "app/globals.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
    const narrow = [...css.matchAll(/@media \(max-width: 639px\) \{((?:[^{}]*\{[^}]*\})*[^{}]*)\}/g)].map((m) => m[1]).join("\n");
    const rule = [...narrow.matchAll(/([^{}]+)\{([^}]*)\}/g)].find((m) => m[1].trim() === ".progress .tabs .tab")?.[2] ?? "";
    expect(rule).toMatch(/padding-left:\s*8px;/);
    expect(rule).toMatch(/padding-right:\s*8px;/);
  });
});

// AC149：過去と比較のクラブの追加
describe("AC149 過去と比較のクラブの追加", () => {
  const form = () => screen.getByRole("form", { name: "比較するクラブを追加" });
  const select = (name: string) => within(form()).getByRole("combobox", { name }) as HTMLSelectElement;
  const selectedText = (name: string) => select(name).selectedOptions[0].textContent;

  it("追加のフォームの初めは 今季・J2・1位 {首位}", async () => {
    await openCurrent("j2", "/j2?view=past");
    expect(selectedText("シーズン")).toBe("2026–27（今季）");
    expect(selectedText("カテゴリ")).toBe("J2");
    expect(selectedText("クラブ")).toBe(`1位 ${leaderClub.name}`);
  });

  it("2025・J2・j2b を選んで「追加」を押すと、router.replace に items を足した URL が渡される", async () => {
    await openCurrent("j2", "/j2?view=past");
    fireEvent.change(select("シーズン"), { target: { value: "2025" } });
    fireEvent.change(select("カテゴリ"), { target: { value: "j2" } });
    fireEvent.change(select("クラブ"), { target: { value: "j2b" } });
    fireEvent.click(within(form()).getByRole("button", { name: "追加" }));
    expect(replace).toHaveBeenCalledWith(`/j2?view=past&items=2026-2027:j2:${leader},2025:j2:j2b`, { scroll: false });
  });

  it("items に 2 つあると、一覧に 2 行・グラフに 2 本の線とライン 2 本。削除で router.replace に /j2?view=past", async () => {
    const { container } = await openCurrent("j2", `/j2?view=past&items=2026-2027:j2:${leader},2025:j2:j2b`);
    expect(itemRows(container)).toEqual([`${leaderClub.name} 2026–27 J2`, "J2B クラブ 2025 J2"]);
    expect(endLabels(container)).toEqual([`${leaderClub.shortName} 2026–27`, "J2B 2025"]);
    expect(lineLabels(container)).toEqual(["自動昇格", "プレーオフ"]);
    expect(screen.getByRole("link", { name: "選択中のクラブを比較" })).toHaveAttribute(
      "href",
      `/compare?items=2026-2027:j2:${leader},2025:j2:j2b${LINES}`,
    );
    fireEvent.click(screen.getByRole("button", { name: "J2B クラブ 2025を削除" }));
    expect(replace).toHaveBeenCalledWith("/j2?view=past", { scroll: false });
  });

  it("同じ項目があるとき・項目が 6 つあるときは「追加」が押せない", async () => {
    const first = await openCurrent("j2", "/j2?view=past");
    // 初めの選択（今季・J2・首位）は既にある
    expect(within(form()).getByRole("button", { name: "追加" })).toBeDisabled();
    first.unmount();
    const six = ["a", "b", "c", "d", "e", "f"].map((x) => `2025:j2:j2${x}`).join(",");
    await openCurrent("j2", `/j2?view=past&items=${six}`);
    fireEvent.change(select("シーズン"), { target: { value: "2024" } });
    expect(within(form()).getByRole("button", { name: "追加" })).toBeDisabled();
  });

  it("items の読み書き：無ければ首位だけ、空文字は項目なし、首位だけなら items を省く", () => {
    const initial = { season: "2026-2027", category: "j2" as const, clubId: leader };
    const all = () => true;
    expect(parsePastItems("?view=past", initial, all)).toEqual([initial]);
    expect(parsePastItems("?view=past&items=", initial, all)).toEqual([]);
    expect(parsePastItems("?view=past&items=2025:j2:j2b,2025:j2:j2b", initial, all)).toEqual([
      { season: "2025", category: "j2", clubId: "j2b" },
    ]);
    expect(pastViewQuery([initial], initial)).toBe("?view=past");
    expect(pastViewQuery([], initial)).toBe("?view=past&items=");
    expect(pastViewQuery([{ season: "2025", category: "j2", clubId: "j2b" }], initial)).toBe("?view=past&items=2025:j2:j2b");
  });

  it("buildSeries はデータの無い項目を飛ばし、線の種類は残った項目で決める", () => {
    const items = [
      { season: "2025", category: "j2" as const, clubId: "j2a" },
      { season: "2019", category: "j2" as const, clubId: "j2a" },
      { season: "2024", category: "j2" as const, clubId: "j2a" },
    ];
    const datasets = { [datasetKey("2025", "j2")]: PAST["2025"].j2!, [datasetKey("2024", "j2")]: PAST["2024"].j2! };
    const series = buildSeries(items, datasets, () => []);
    expect(series.map((s) => s.item.season)).toEqual(["2025", "2024"]);
    // 同じクラブ（同じ色）なので 1 本めは実線、2 本めは破線
    expect(series.map((s) => s.dash)).toEqual(["", "8 4"]);
  });

  it("items= では「比較するクラブを追加してください」が出てグラフは無く、追加のフォームはある", async () => {
    const { container } = await openCurrent("j2", "/j2?view=past&items=");
    expect(screen.getByText("比較するクラブを追加してください")).toBeInTheDocument();
    expect(container.querySelector(".past-compare figure.chart")).toBeNull();
    expect(form()).toBeInTheDocument();
  });
});

// AC150：過去と比較のラインの削除
describe("AC150 過去と比較のラインの削除", () => {
  const lineRows = (c: HTMLElement) => [...c.querySelectorAll(".compare-items li > span")].map((e) => e.textContent);

  it("項目の後ろに 2 本のラインと削除ボタンがあり、「プレーオフラインを削除」で router.replace に lines=j2:2", async () => {
    const { container } = await openCurrent("j2", "/j2?view=past");
    expect(lineRows(container)).toEqual(["自動昇格ライン", "プレーオフライン"]);
    expect(screen.getByRole("button", { name: "自動昇格ラインを削除" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "プレーオフラインを削除" }));
    expect(replace).toHaveBeenCalledWith("/j2?view=past&lines=j2:2", { scroll: false });
  });

  it("lines=j2:2 では点線は「自動昇格」だけ、説明文は最終2位、比較ページへのリンクも lines=j2:2", async () => {
    const { container } = await openCurrent("j2", "/j2?view=past&lines=j2:2");
    expect(lineLabels(container)).toEqual(["自動昇格"]);
    expect(container.querySelector(".past-view-note")!.textContent).toContain(
      "点線は、過去のシーズン（2025・2024）に最終2位だったクラブの、節ごとの勝ち点の平均です。",
    );
    expect(screen.getByRole("link", { name: "選択中のクラブを比較" })).toHaveAttribute(
      "href",
      `/compare?items=2026-2027:j2:${leader}&lines=j2:2`,
    );
  });

  it("lines= では点線も説明文の 1 文めも無く、比較ページへのリンクに lines が無い", async () => {
    const { container } = await openCurrent("j2", "/j2?view=past&lines=");
    expect(lineLabels(container)).toEqual([]);
    const note = container.querySelector(".past-view-note")!;
    expect(note.textContent).not.toContain("点線は");
    expect(within(note as HTMLElement).getByRole("link")).toHaveAttribute("href", `/compare?items=2026-2027:j2:${leader}`);
  });

  it("lines=j2:17（PAST_VIEW_LINES に無い）は無視されて点線は出ない", async () => {
    const { container } = await openCurrent("j2", "/j2?view=past&lines=j2:17");
    expect(lineLabels(container)).toEqual([]);
  });

  it("項目の追加・削除をしても lines は保たれる", async () => {
    await openCurrent("j2", `/j2?view=past&items=2026-2027:j2:${leader},2025:j2:j2b&lines=j2:6`);
    fireEvent.click(screen.getByRole("button", { name: "J2B クラブ 2025を削除" }));
    expect(replace).toHaveBeenLastCalledWith("/j2?view=past&lines=j2:6", { scroll: false });
  });

  it("「勝ち点推移」に切り替えてから「過去と比較」に戻ると、点線は 2 本に戻る", async () => {
    const { container } = await openCurrent("j2", "/j2?view=past&lines=j2:2");
    fireEvent.click(screen.getByRole("tab", { name: "勝ち点推移" }));
    fireEvent.click(screen.getByRole("tab", { name: "過去と比較" }));
    expect(window.location.search).toBe("?view=past");
    expect(lineLabels(container)).toEqual(["自動昇格", "プレーオフ"]);
  });
});

// AC156：過去と比較のラインの追加
describe("AC156 過去と比較のラインの追加", () => {
  const lineRows = (c: HTMLElement) => [...c.querySelectorAll(".compare-items li > span")].map((e) => e.textContent);
  const lineForm = () => screen.getByRole("form", { name: "順位ラインを追加" });
  const itemForm = () => screen.getByRole("form", { name: "比較するクラブを追加" });
  const ADDED = "&lines=j2:2,j2:6,j1:1";
  /** ページ（サーバー）が CategoryPageBody に渡す、URL の lines のライン */
  const pastLinesFor = async (query: Record<string, string>) =>
    ((await chartPage.default(params({ category: "j2" }, query))) as { props: { pastLines: { key: string; values: (number | null)[] }[] } }).props.pastLines;

  it("項目の追加のフォームの下に「順位ラインを追加」のフォームがあり、初めは「J1 優勝ライン（1位）」「平均」", async () => {
    await openCurrent("j2", "/j2?view=past");
    const form = lineForm();
    // 項目の追加のフォームより後ろにある
    expect(itemForm().compareDocumentPosition(form) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    const [line, season] = within(form).getAllByRole("combobox") as HTMLSelectElement[];
    expect(line.selectedOptions[0].textContent).toBe("J1 優勝ライン（1位）");
    expect(season.selectedOptions[0].textContent).toBe("平均");
  });

  it("「追加」を押すと router.replace に lines=j2:2,j2:6,j1:1 が渡される", async () => {
    await openCurrent("j2", "/j2?view=past");
    fireEvent.click(within(lineForm()).getByRole("button", { name: "追加" }));
    expect(replace).toHaveBeenCalledWith(`/j2?view=past${ADDED}`, { scroll: false });
  });

  it("lines=j2:2,j2:6,j1:1 では、一覧・右端ラベルに 3 本が並び、「追加」は押せず、説明文は最終2・6位、比較ページへのリンクに 3 本", async () => {
    const { container } = await openCurrent("j2", `/j2?view=past${ADDED}`);
    expect(lineRows(container)).toEqual(["自動昇格ライン", "プレーオフライン", "J1 優勝ライン"]);
    expect(lineLabels(container)).toEqual(["自動昇格", "プレーオフ", "J1 優勝ライン"]);
    expect(screen.getByRole("button", { name: "J1 優勝ラインを削除" })).toBeInTheDocument();
    expect(within(lineForm()).getByRole("button", { name: "追加" })).toBeDisabled();
    expect(container.querySelector(".past-view-note")!.textContent).toContain(
      "点線は、過去のシーズン（2025・2024）に最終2・6位だったクラブの、節ごとの勝ち点の平均です。",
    );
    expect(screen.getByRole("link", { name: "選択中のクラブを比較" })).toHaveAttribute(
      "href",
      `/compare?items=2026-2027:j2:${leader}&lines=j2:2,j2:6,j1:1`,
    );
  });

  it("J1 優勝ラインの値は computeRankLine(j1・1位, referenceSeasons(今季の J1, J1 の過去シーズン)) と一致する", async () => {
    const lines = await pastLinesFor({ view: "past", lines: "j2:2,j2:6,j1:1" });
    const j1Line = lines.find((l) => l.key === "l_j1_1_avg")!;
    expect(j1Line.values).toEqual(
      computeRankLine({ category: "j1", rank: 1 }, referenceSeasons(CURRENT.j1, pastOf("j1")))!.values,
    );
  });

  it("lines=j2:6:2025 では「J2 プレーオフライン 2025」が出て、値は 2025 年 J2 の最終 6 位のクラブの勝ち点そのもの。説明文の 1 文めは無い", async () => {
    const { container } = await openCurrent("j2", "/j2?view=past&lines=j2:6:2025");
    expect(lineRows(container)).toEqual(["J2 プレーオフライン 2025"]);
    expect(lineLabels(container)).toEqual(["J2 プレーオフライン 2025"]);
    expect(container.querySelector(".past-view-note")!.textContent).not.toContain("点線は");

    const progress = computeProgress(PAST["2025"].j2!);
    const sixth = progress.at(-1)!.find((r) => r.rank === 6)!.clubId;
    const expected = progress.map((rows) => rows.find((r) => r.clubId === sixth)!.points);
    const lines = await pastLinesFor({ view: "past", lines: "j2:6:2025" });
    expect(lines.map((l) => l.values)).toEqual([expected]);
  });

  it("lines=j2:6,j2:2 で「追加」を押すと、並びを保って lines=j2:6,j2:2,j1:1 が渡される", async () => {
    const { container } = await openCurrent("j2", "/j2?view=past&lines=j2:6,j2:2");
    expect(lineRows(container)).toEqual(["プレーオフライン", "自動昇格ライン"]);
    fireEvent.click(within(lineForm()).getByRole("button", { name: "追加" }));
    expect(replace).toHaveBeenCalledWith("/j2?view=past&lines=j2:6,j2:2,j1:1", { scroll: false });
  });

  it("lines=j2:2,j2:6（初めと同じ並び）のときに項目を削除すると、URL に lines は付かない", async () => {
    await openCurrent("j2", `/j2?view=past&items=2026-2027:j2:${leader},2025:j2:j2b&lines=j2:2,j2:6`);
    fireEvent.click(screen.getByRole("button", { name: "J2B クラブ 2025を削除" }));
    expect(replace).toHaveBeenLastCalledWith("/j2?view=past", { scroll: false });
  });

  it("lines=j2:5（表に無い）は無視されて点線は出ない", async () => {
    const { container } = await openCurrent("j2", "/j2?view=past&lines=j2:5");
    expect(lineLabels(container)).toEqual([]);
  });
});
