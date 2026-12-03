import { act, fireEvent, render } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { CategoryView } from "@/components/CategoryView";
import { lightModeColor } from "@/lib/color";
import { FAVORITES_KEY } from "@/lib/favorites";
import type { SeasonData } from "@/lib/types";
import { match, season } from "./helpers";

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn() }) }));

// 20 クラブ・2 節消化。色はクラブごとに変える（柏の黄色も入れて、ライト用の色が使われることも見る）
const ids = Array.from({ length: 20 }, (_, i) => `c${String(i + 1).padStart(2, "0")}`);
const colorOf = (i: number) => (i === 0 ? "#E3B500" : `#${(0x102030 + i * 0x070b05).toString(16).padStart(6, "0")}`);
function twentyClubs(): SeasonData {
  const matches = [1, 2].flatMap((round) =>
    Array.from({ length: 10 }, (_, i) => {
      const [home, away] = round === 1 ? [ids[i], ids[i + 10]] : [ids[i + 10], ids[(i + 1) % 10]];
      return match(round, home, away, [(i + round) % 3, i % 2]);
    }),
  );
  const data = season(ids, matches);
  return { ...data, clubs: data.clubs.map((c) => ({ ...c, color: colorOf(ids.indexOf(c.clubId)) })) };
}

const curve = (container: HTMLElement, id: string) =>
  container.querySelector(`.club-line-${id} .recharts-line-curve`)!;
const endLabel = (container: HTMLElement, id: string) => container.querySelector(`.end-label-${id}`)!;
const expectClubColor = (container: HTMLElement) =>
  ids.forEach((id, i) => {
    expect(curve(container, id)).toHaveAttribute("stroke", lightModeColor(colorOf(i)));
    expect(endLabel(container, id)).toHaveAttribute("fill", lightModeColor(colorOf(i)));
  });

beforeEach(() => window.localStorage.clear());

// AC115：推移グラフの線はいつもクラブカラー
describe("AC115 推移グラフの線はいつもクラブカラー", () => {
  it("20 クラブ・お気に入りも強調も無いとき、線と右端ラベルはどれもクラブカラーで、グレーは無い", () => {
    const { container } = render(<CategoryView data={twentyClubs()} />);
    expectClubColor(container);
    expect(container.querySelector(".is-neutral")).toBeNull();
    expect(container.querySelector(".chart-note")).toBeNull();
    expect(container.querySelector("figure.chart figcaption")).toBeNull();
  });

  it("お気に入りの線が 3px・ほかは 2px で、どれもクラブカラーのまま", () => {
    window.localStorage.setItem(FAVORITES_KEY, JSON.stringify(["c03"]));
    const { container } = render(<CategoryView data={twentyClubs()} />);
    expect(curve(container, "c03")).toHaveAttribute("stroke-width", "3");
    expect(curve(container, "c04")).toHaveAttribute("stroke-width", "2");
    expectClubColor(container);
  });

  it("右端ラベルにホバー・フォーカスすると、ほかの線は薄くなるが色はクラブカラーのまま", () => {
    const { container } = render(<CategoryView data={twentyClubs()} />);
    fireEvent.mouseEnter(endLabel(container, "c05"));
    expect(curve(container, "c06")).toHaveAttribute("stroke-opacity", "0.15");
    expectClubColor(container);
    fireEvent.mouseLeave(endLabel(container, "c05"));

    act(() => (endLabel(container, "c07") as SVGElement).focus());
    expect(curve(container, "c08")).toHaveAttribute("stroke-opacity", "0.15");
    expectClubColor(container);
  });
});
