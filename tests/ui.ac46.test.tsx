import { render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { CategoryView } from "@/components/CategoryView";
import { FAVORITES_KEY } from "@/lib/favorites";
import type { SeasonData } from "@/lib/types";
import { seasonFor } from "./uiFixture";

const R2 = "https://r2.thesportsdb.com/images/media/team/badge";

/**
 * uiFixture の j1。aa は r2 のエンブレムあり、bb は r2 以外、cc・dd は無し。
 * updatedAt を第 4 節（aa H bb 8/28）より前にして、aa の次の試合を第 4 節にする
 */
const base = seasonFor("j1");
const data: SeasonData = {
  ...base,
  updatedAt: "2026-08-22T00:00:00.000Z",
  clubs: base.clubs.map((c) =>
    c.clubId === "j1aa"
      ? { ...c, badgeUrl: `${R2}/aa.png` }
      : c.clubId === "j1bb"
        ? { ...c, badgeUrl: "https://example.com/bb.png" }
        : c,
  ),
};

/** 要素の中のエンブレム・色見本・リンクを、出てくる順に */
const sequence = (el: Element) =>
  [...el.querySelectorAll("img, .swatch, a")].map((n) =>
    n.tagName === "IMG" ? `img:${n.getAttribute("src")}` : n.tagName === "A" ? `a:${n.textContent}` : "swatch",
  );

beforeEach(() => window.localStorage.clear());
afterEach(() => window.localStorage.clear());

// AC46：クラブ選択パネルとお気に入りクラブの次の試合のエンブレム
describe("AC46 エンブレムの追加", () => {
  it("クラブ選択パネル：色見本の右（略称の左）にエンブレム。無いクラブは色見本だけ", () => {
    render(<CategoryView data={data} />);
    const aa = screen.getByRole("checkbox", { name: "J1AA クラブを表示" }).closest("label")!;
    expect(sequence(aa)).toEqual(["swatch", `img:${R2}/aa.png/tiny`]);
    const img = aa.querySelector("img")!;
    expect(img).toHaveAttribute("alt", "");
    expect(img).toHaveAttribute("width", "20");
    expect(img.nextSibling?.textContent).toBe("J1AA");

    for (const name of ["J1BB", "J1CC"]) {
      const label = screen.getByRole("checkbox", { name: `${name} クラブを表示` }).closest("label")!;
      expect(sequence(label)).toEqual(["swatch"]);
    }
  });

  it("お気に入りの次の試合：クラブ名と対戦相手名の左にそれぞれのエンブレム（無ければ色見本）", () => {
    window.localStorage.setItem(FAVORITES_KEY, JSON.stringify(["j1aa", "j1bb"]));
    render(<CategoryView data={data} />);
    const list = screen.getByRole("list", { name: "お気に入りクラブの次の試合" });
    const [aa, bb] = list.querySelectorAll("li");
    expect(aa).toHaveAttribute("data-club-id", "j1aa");
    expect(sequence(aa)).toEqual([`img:${R2}/aa.png/tiny`, "a:J1AA クラブ", "swatch", "a:J1BB クラブ"]);
    expect(sequence(bb)).toEqual(["swatch", "a:J1BB クラブ", `img:${R2}/aa.png/tiny`, "a:J1AA クラブ"]);
  });
});
