import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ChartTooltip } from "@/components/ProgressChart";
import { CategoryView } from "@/components/CategoryView";
import { comparePath } from "@/lib/compare";
import { getSeason } from "@/lib/data";
import { FAVORITES_KEY } from "@/lib/favorites";
import { NARROW_QUERY } from "@/lib/media";
import { computeProgress } from "@/lib/standings";
import { serializeViewState } from "@/lib/viewState";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn() }), usePathname: () => "/j1" }));

/** 実データの J1（20 クラブ） */
const data = getSeason("j1");
const ids = data.clubs.map((c) => c.clubId);
/** 消化済みの最大節の順位表の順 */
const order = [...computeProgress(data).at(-1)!].sort((a, b) => a.rank - b.rank).map((r) => r.clubId);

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

// AC166：スマホの初めの選択と選んでいないクラブの線（spec「全画面共通：スマホの画面」のフェーズ 2。2026-12-31 に改訂）
describe("AC166 スマホの初めの選択と選んでいないクラブの線", () => {
  it("760px 未満・clubs の無い /j1：760px 以上と同じく全 20 クラブが色つきで、灰色の線は無い。URL に clubs は付かない", () => {
    setWidth(true);
    const { container } = render(<CategoryView data={data} />);
    expect(new Set(coloredLines(container))).toEqual(new Set(ids));
    expect(mutedLines(container)).toHaveLength(0);
    expect(window.location.search).toBe("");
  });

  it("お気に入りがあっても初めは全クラブ。「選択中のクラブを比較」は 7 クラブ以上なので押せない（760px 以上と同じ）", () => {
    window.localStorage.setItem(FAVORITES_KEY, JSON.stringify([order[9]]));
    setWidth(true);
    const { container } = render(<CategoryView data={data} />);
    expect(new Set(coloredLines(container))).toEqual(new Set(ids));
    expect(screen.queryByRole("link", { name: "選択中のクラブを比較" })).toBeNull();
    expect(container.querySelector(".link-disabled")).toHaveTextContent("選択中のクラブを比較");
  });

  it("「全解除」のあと 2 クラブを選ぶと、その 2 クラブだけ色つきで、ほかの 18 クラブは灰色の線。比較のリンク先の items はその 2 クラブ（順位表の順）", () => {
    setWidth(true);
    const { container } = render(<CategoryView data={data} />);
    fireEvent.click(screen.getByRole("button", { name: /^クラブを選ぶ / }));
    const sheet = screen.getByRole("dialog", { name: "表示するクラブ" });
    fireEvent.click(within(sheet).getByRole("button", { name: "全解除" }));
    const picked = [order[4], order[1]];
    for (const id of picked) {
      fireEvent.click(within(sheet).getByRole("checkbox", { name: data.clubs.find((c) => c.clubId === id)!.name }));
    }
    expect(new Set(coloredLines(container))).toEqual(new Set(picked));
    expect(mutedLines(container)).toHaveLength(18);
    expect(compareLink()).toHaveAttribute(
      "href",
      comparePath([order[1], order[4]].map((clubId) => ({ season: data.season, category: data.category, clubId }))),
    );
  });

  it("/j1?clubs=kashima,urawa はその 2 クラブで、ほかの 18 クラブは灰色の線", () => {
    window.history.replaceState(null, "", "/j1?clubs=kashima,urawa");
    setWidth(true);
    const { container } = render(<CategoryView data={data} />);
    expect(new Set(coloredLines(container))).toEqual(new Set(["kashima", "urawa"]));
    expect(mutedLines(container)).toHaveLength(18);
  });

  it("灰色の線は押しても強調しない（pointer-events: none）", () => {
    window.history.replaceState(null, "", "/j1?clubs=kashima,urawa");
    setWidth(true);
    const { container } = render(<CategoryView data={data} />);
    expect(mutedLines(container).length).toBeGreaterThan(0);
    for (const line of mutedLines(container)) {
      // Recharts は style を線の g の中の path に付ける
      expect(line.querySelector("path")?.getAttribute("style") ?? "").toMatch(/pointer-events:\s*none/);
    }
  });

  it("「全選択」で全クラブに戻すと、clubs は省かれる（760px 以上と同じ）", () => {
    window.history.replaceState(null, "", "/j1?clubs=kashima,urawa");
    setWidth(true);
    render(<CategoryView data={data} />);
    fireEvent.click(screen.getByRole("button", { name: /^クラブを選ぶ / }));
    fireEvent.click(within(screen.getByRole("dialog", { name: "表示するクラブ" })).getByRole("button", { name: "全選択" }));
    expect(window.location.search).toBe("");
    expect(serializeViewState({ mode: "points", pinned: null, table: "all", selected: new Set(ids) }, ids)).toBe("");
  });

  it("760px 以上では、選んでいないクラブの線は描かない（灰色の線は無い）", () => {
    window.history.replaceState(null, "", "/j1?clubs=kashima,urawa");
    setWidth(false);
    const { container } = render(<CategoryView data={data} />);
    expect(new Set(coloredLines(container))).toEqual(new Set(["kashima", "urawa"]));
    expect(mutedLines(container)).toHaveLength(0);
  });

  it("ツールチップには、clubsById にあるクラブ（色つきの線）だけを出す", () => {
    const progress = computeProgress(data);
    const shown = data.clubs.filter((c) => c.clubId === "kashima" || c.clubId === "urawa");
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
    expect(screen.getAllByRole("listitem")).toHaveLength(2);
  });
});
