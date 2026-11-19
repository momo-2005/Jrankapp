import { render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { CategoryView } from "@/components/CategoryView";
import { FAVORITES_KEY } from "@/lib/favorites";
import type { SeasonData } from "@/lib/types";
import { seasonFor } from "./uiFixture";

/** uiFixture の j1。updatedAt を第 4 節（aa H bb 8/28）より前にして、aa の次の試合を第 4 節にする */
const data: SeasonData = { ...seasonFor("j1"), updatedAt: "2026-08-22T00:00:00.000Z" };

/** 要素の中の画像・色見本・リンクを、出てくる順に */
const sequence = (el: Element) =>
  [...el.querySelectorAll("img, .swatch, a")].map((n) =>
    n.tagName === "IMG" ? "img" : n.tagName === "A" ? `a:${n.textContent}` : "swatch",
  );

beforeEach(() => window.localStorage.clear());
afterEach(() => window.localStorage.clear());

// AC46（削除）：クラブ選択パネルとお気に入りクラブの次の試合にエンブレムは出ない（AC80）
describe("AC46 エンブレムの追加（削除）", () => {
  it("クラブ選択パネル：各クラブは線との対応を示す色見本と略称だけ", () => {
    render(<CategoryView data={data} />);
    for (const name of ["J1AA", "J1BB", "J1CC"]) {
      const label = screen.getByRole("checkbox", { name: `${name} クラブを表示` }).closest("label")!;
      expect(sequence(label)).toEqual(["swatch"]);
      expect(label).toHaveTextContent(name);
    }
  });

  it("お気に入りの次の試合：クラブ名と対戦相手名だけで、画像も色見本も出ない", () => {
    window.localStorage.setItem(FAVORITES_KEY, JSON.stringify(["j1aa", "j1bb"]));
    render(<CategoryView data={data} />);
    const list = screen.getByRole("list", { name: "お気に入りクラブの次の試合" });
    const [aa, bb] = list.querySelectorAll("li");
    expect(aa).toHaveAttribute("data-club-id", "j1aa");
    expect(sequence(aa)).toEqual(["a:J1AA クラブ", "a:J1BB クラブ"]);
    expect(sequence(bb)).toEqual(["a:J1BB クラブ", "a:J1AA クラブ"]);
  });
});
