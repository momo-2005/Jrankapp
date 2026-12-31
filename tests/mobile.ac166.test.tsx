import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ChartTooltip } from "@/components/ProgressChart";
import { CategoryView } from "@/components/CategoryView";
import { comparePath } from "@/lib/compare";
import { getSeason } from "@/lib/data";
import { FAVORITES_KEY } from "@/lib/favorites";
import { NARROW_QUERY } from "@/lib/media";
import { computeProgress } from "@/lib/standings";
import { parseViewState, serializeViewState } from "@/lib/viewState";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn() }), usePathname: () => "/j1" }));

/** 実データの J1（20 クラブ） */
const data = getSeason("j1");
const ids = data.clubs.map((c) => c.clubId);
/** 消化済みの最大節の順位表の順 */
const order = [...computeProgress(data).at(-1)!].sort((a, b) => a.rank - b.rank).map((r) => r.clubId);
const top6 = order.slice(0, 6);

function setWidth(narrow: boolean) {
  vi.stubGlobal(
    "matchMedia",
    vi.fn((query: string) => ({ matches: narrow && query === NARROW_QUERY, media: query, addEventListener: vi.fn(), removeEventListener: vi.fn() })),
  );
}

/** 色つきの線（選んでいるクラブ）と灰色の線（選んでいないクラブ）の clubId */
const coloredLines = (c: HTMLElement) =>
  [...c.querySelectorAll<SVGElement>("g.club-line, path.club-line, .recharts-line.club-line")]
    .map((e) => [...e.classList].find((k) => k.startsWith("club-line-") && !k.startsWith("club-line-muted"))?.slice("club-line-".length))
    .filter((id): id is string => Boolean(id));
const mutedLines = (c: HTMLElement) => c.querySelectorAll(".club-line-muted");
const compareLink = () => screen.getByRole("link", { name: "選択中のクラブを比較" });

beforeEach(() => {
  window.history.replaceState(null, "", "/j1");
  window.localStorage.clear();
  window.sessionStorage.clear();
});
afterEach(() => {
  vi.unstubAllGlobals();
  cleanup();
});

// AC166：スマホの初めの選択（画面）（spec「全画面共通：スマホの画面」のフェーズ 2）
describe("AC166 スマホの初めの選択（画面）", () => {
  it("760px 未満・clubs の無い /j1：上位 6 クラブだけ色つきで、ほかの 14 クラブは灰色の線。右端ラベルは 6 つ。URL に clubs は付かない", () => {
    setWidth(true);
    const { container } = render(<CategoryView data={data} />);
    expect(new Set(coloredLines(container))).toEqual(new Set(top6));
    expect(mutedLines(container)).toHaveLength(14);
    expect([...container.querySelectorAll(".end-label")].map((e) => e.textContent).sort()).toEqual(
      top6.map((id) => data.clubs.find((c) => c.clubId === id)!.shortName).sort(),
    );
    expect(window.location.search).toBe("");
  });

  it("「選択中のクラブを比較」は押せて、リンク先の items はその 6 クラブ（順位表の順）", () => {
    setWidth(true);
    render(<CategoryView data={data} />);
    expect(compareLink()).toHaveAttribute(
      "href",
      comparePath(top6.map((clubId) => ({ season: data.season, category: data.category, clubId }))),
    );
  });

  it("お気に入りに 10 位のクラブがあると、そのクラブを含む 6 クラブ（上位 5 クラブ＋そのクラブ）", () => {
    window.localStorage.setItem(FAVORITES_KEY, JSON.stringify([order[9], "no-such-club"]));
    setWidth(true);
    const { container } = render(<CategoryView data={data} />);
    expect(new Set(coloredLines(container))).toEqual(new Set([...order.slice(0, 5), order[9]]));
  });

  it("/j1?clubs=kashima,urawa はその 2 クラブ（URL の指定が最優先）", () => {
    window.history.replaceState(null, "", "/j1?clubs=kashima,urawa");
    setWidth(true);
    const { container } = render(<CategoryView data={data} />);
    expect(new Set(coloredLines(container))).toEqual(new Set(["kashima", "urawa"]));
    expect(mutedLines(container)).toHaveLength(18);
  });

  it("灰色の線は押しても強調しない（pointer-events: none）", () => {
    setWidth(true);
    const { container } = render(<CategoryView data={data} />);
    for (const line of mutedLines(container)) {
      // Recharts は style を線の g の中の path に付ける
      expect(line.querySelector("path")?.getAttribute("style") ?? "").toMatch(/pointer-events:\s*none/);
    }
  });

  it("「全選択」を押すと clubs に全 20 クラブの clubId が並ぶ（省くと読み直したときに 6 クラブに戻るため）", () => {
    setWidth(true);
    render(<CategoryView data={data} />);
    fireEvent.click(screen.getByRole("button", { name: /^クラブを選ぶ / }));
    fireEvent.click(within(screen.getByRole("dialog", { name: "表示するクラブ" })).getByRole("button", { name: "全選択" }));
    expect(window.location.search).toBe(`?clubs=${ids.join(",")}`);
  });

  it("読み込んだあとに画面幅が広くなっても、初めの選択は変えない（灰色の線は消える）", () => {
    let narrow = true;
    const listeners: (() => void)[] = [];
    vi.stubGlobal(
      "matchMedia",
      vi.fn((query: string) => ({
        get matches() {
          return narrow && query === NARROW_QUERY;
        },
        media: query,
        addEventListener: (_: string, f: () => void) => listeners.push(f),
        removeEventListener: vi.fn(),
      })),
    );
    const { container } = render(<CategoryView data={data} />);
    act(() => {
      narrow = false;
      listeners.forEach((f) => f());
    });
    expect(new Set(coloredLines(container))).toEqual(new Set(top6));
    expect(mutedLines(container)).toHaveLength(0);
  });

  it("760px 以上で clubs の無い /j1 は今までどおり全クラブで、灰色の線は無い", () => {
    setWidth(false);
    const { container } = render(<CategoryView data={data} />);
    expect(new Set(coloredLines(container))).toEqual(new Set(ids));
    expect(mutedLines(container)).toHaveLength(0);
  });

  it("serializeViewState：初めの選択と同じなら clubs を省き、初めの選択が 6 クラブのとき全クラブを選ぶと clubs に全クラブを書く", () => {
    const base = { mode: "points" as const, pinned: null, table: "all" as const };
    expect(serializeViewState({ ...base, selected: new Set(top6) }, ids, top6)).toBe("");
    expect(serializeViewState({ ...base, selected: new Set(ids) }, ids, top6)).toBe(`?clubs=${ids.join(",")}`);
    // 初めの選択を渡さないとき（760px 以上）は今までどおり
    expect(serializeViewState({ ...base, selected: new Set(ids) }, ids)).toBe("");
    expect(parseViewState("", ids, false, top6).selected).toEqual(new Set(top6));
    expect(parseViewState("?clubs=kashima", ids, false, top6).selected).toEqual(new Set(["kashima"]));
    // 「過去と比較」からほかのタブへ戻ると、初めの選択に戻る（clubs は付かない）
    const back = parseViewState("?view=past", ids, true, top6);
    expect(serializeViewState({ ...back, mode: "points" }, ids, top6)).toBe("");
  });

  it("ツールチップには、clubsById にあるクラブ（色つきの線）だけを出す", () => {
    const progress = computeProgress(data);
    const shown = data.clubs.filter((c) => top6.includes(c.clubId));
    render(
      <ChartTooltip
        active
        label={progress.length}
        payload={ids.map((id) => ({ dataKey: id }))}
        progress={progress}
        clubsById={new Map(shown.map((c) => [c.clubId, c]))}
        highlightedClubId={null}
        mode="points"
      />,
    );
    expect(screen.getAllByRole("listitem")).toHaveLength(6);
  });
});
