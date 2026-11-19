import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ClubSearch } from "@/components/ClubSearch";
import { SearchCatalogProvider } from "@/components/SearchCatalog";
import clubs from "@/data/clubs.json";
import { buildSearchCatalog, normalizeSearch, searchClubs, type SearchClub } from "@/lib/clubSearch";
import type { ClubEntry, SeasonData } from "@/lib/types";

const entry = (clubId: string, name: string, shortName: string, category?: "j1" | "j2" | "j3"): ClubEntry => ({
  clubId,
  sourceTeamId: `src-${clubId}`,
  name,
  shortName,
  color: "#336699",
  ...(category ? { category } : {}),
});

const pastSeason = (season: string, category: "j1" | "j2" | "j3", clubIds: string[]): SeasonData => ({
  season,
  category,
  totalRounds: 38,
  updatedAt: "2025-12-01T00:00:00+09:00",
  clubs: clubIds.map((id) => ({ ...entry(id, id, id), category })),
  matches: [],
});

// 実データの clubs.json をそのまま使う（読み仮名・現行の所属つき）
const real = buildSearchCatalog(clubs as ClubEntry[], []);
const names = (input: string, catalog: readonly SearchClub[] = real) => searchClubs(catalog, input).map((c) => c.name);

function show(catalog: readonly SearchClub[] = real, onNavigate = vi.fn()) {
  render(
    <SearchCatalogProvider catalog={catalog}>
      <ClubSearch onNavigate={onNavigate} />
    </SearchCatalogProvider>,
  );
  return { box: screen.getByRole("combobox", { name: "クラブを検索" }) as HTMLInputElement, onNavigate };
}
const options = () => screen.queryAllByRole("option");

describe("AC64 クラブ検索", () => {
  it("「かしま」「鹿島」「ｶｼﾏ」のどれでも鹿島アントラーズが出る", () => {
    for (const q of ["かしま", "鹿島", "ｶｼﾏ", "  カシマ  "]) expect(names(q)).toContain("鹿島アントラーズ");
    expect(normalizeSearch("ｶｼﾏ")).toBe("かしま");
    expect(normalizeSearch("ＦＣ")).toBe("fc");
  });

  it("「東京」で始まるクラブ（東京ヴェルディ）が、途中に含むクラブ（FC東京）より先", () => {
    const got = names("東京");
    expect(got.indexOf("東京ヴェルディ")).toBeGreaterThanOrEqual(0);
    expect(got.indexOf("東京ヴェルディ")).toBeLessThan(got.indexOf("FC東京"));
  });

  it("同じグループの中は、現行の J1→J2→J3、同じカテゴリは名前順、最後に過去だけのクラブ", () => {
    const catalog = buildSearchCatalog(
      [
        entry("p", "あ過去クラブ", "過去", undefined),
        entry("c3", "あJ3クラブ", "J3", "j3"),
        entry("b1", "いJ1クラブ", "J1b", "j1"),
        entry("a1", "あJ1クラブ", "J1a", "j1"),
        entry("c2", "あJ2クラブ", "J2", "j2"),
      ],
      [pastSeason("2023", "j3", ["p"])],
    );
    expect(names("クラブ", catalog)).toEqual(["あJ1クラブ", "いJ1クラブ", "あJ2クラブ", "あJ3クラブ", "あ過去クラブ"]);
  });

  it("候補は最大 8 件。入力が空なら出ない", () => {
    expect(searchClubs(real, "fc").length).toBe(8);
    expect(searchClubs(real, "   ")).toEqual([]);
  });

  it("過去シーズンだけのクラブは、いた最後のシーズンの画面 3 へ移り、所属に「{シーズン} {カテゴリ}」が出る", () => {
    const catalog = buildSearchCatalog(
      [entry("old", "むかしFC", "むかし")],
      [pastSeason("2022", "j3", ["old"]), pastSeason("2024", "j2", ["old"]), pastSeason("2021", "j3", ["old"])],
    );
    show(catalog);
    fireEvent.change(screen.getByRole("combobox"), { target: { value: "むかし" } });
    const opt = screen.getByRole("option", { name: /むかしFC/ });
    expect(opt).toHaveAttribute("href", "/seasons/2024/j2/clubs/old");
    expect(opt.textContent).toContain("2024 J2");
  });

  it("入力すると listbox に候補（option）が出て、現行シーズンのクラブは /{category}/clubs/{clubId} へのリンク", () => {
    const { box } = show();
    expect(box).toHaveAttribute("aria-expanded", "false");
    fireEvent.change(box, { target: { value: "かしま" } });
    expect(box).toHaveAttribute("aria-expanded", "true");
    const list = screen.getByRole("listbox");
    expect(box).toHaveAttribute("aria-controls", list.id);
    const opt = within(list).getByRole("option", { name: /鹿島アントラーズ/ });
    expect(opt).toHaveAttribute("href", "/j1/clubs/kashima");
  });

  it("一致が無ければ「見つかりませんでした」", () => {
    const { box } = show();
    fireEvent.change(box, { target: { value: "ぜったいにないくらぶ" } });
    expect(options()).toHaveLength(0);
    expect(screen.getByText("見つかりませんでした")).toBeInTheDocument();
  });

  it("↓ で候補を選び（aria-activedescendant）、Enter でそのリンクへ移って入力が空になる", () => {
    const { box, onNavigate } = show();
    fireEvent.change(box, { target: { value: "東京" } });
    fireEvent.keyDown(box, { key: "ArrowDown" });
    fireEvent.keyDown(box, { key: "ArrowDown" });
    const second = options()[1];
    expect(box).toHaveAttribute("aria-activedescendant", second.id);
    expect(second).toHaveAttribute("aria-selected", "true");
    const clicked = vi.fn((e: Event) => e.preventDefault());
    second.addEventListener("click", clicked);
    fireEvent.keyDown(box, { key: "Enter" });
    expect(clicked).toHaveBeenCalledTimes(1);
    expect(box.value).toBe("");
    expect(onNavigate).toHaveBeenCalled();
  });

  it("何も選ばずに Enter なら先頭の候補へ移る", () => {
    const { box } = show();
    fireEvent.change(box, { target: { value: "東京" } });
    const first = options()[0];
    const clicked = vi.fn((e: Event) => e.preventDefault());
    first.addEventListener("click", clicked);
    fireEvent.keyDown(box, { key: "Enter" });
    expect(clicked).toHaveBeenCalledTimes(1);
  });

  it("候補をクリックしても移り、入力が空になる", () => {
    const { box } = show();
    fireEvent.change(box, { target: { value: "かしま" } });
    const opt = screen.getByRole("option", { name: /鹿島アントラーズ/ });
    opt.addEventListener("click", (e) => e.preventDefault());
    fireEvent.click(opt);
    expect(box.value).toBe("");
    expect(options()).toHaveLength(0);
  });

  it("Esc で候補が閉じて入力は残る。ドロワーの Esc（document）までは届かない", () => {
    const { box } = show();
    const onDocumentKey = vi.fn();
    document.addEventListener("keydown", onDocumentKey);
    fireEvent.change(box, { target: { value: "かしま" } });
    fireEvent.keyDown(box, { key: "Escape" });
    expect(options()).toHaveLength(0);
    expect(box).toHaveAttribute("aria-expanded", "false");
    expect(box.value).toBe("かしま");
    expect(onDocumentKey).not.toHaveBeenCalled();
    document.removeEventListener("keydown", onDocumentKey);
  });

  it("入力欄の外を押す（フォーカスが外れる）と候補が閉じる", () => {
    const { box } = show();
    fireEvent.change(box, { target: { value: "かしま" } });
    fireEvent.blur(box);
    expect(options()).toHaveLength(0);
  });

  it("日本語入力の変換中の Enter（isComposing・keyCode 229）では移らない（レビュー指摘の再発防止）", () => {
    const { box } = show();
    fireEvent.change(box, { target: { value: "かしま" } });
    const opt = screen.getByRole("option", { name: /鹿島アントラーズ/ });
    const clicked = vi.fn((e: Event) => e.preventDefault());
    opt.addEventListener("click", clicked);
    fireEvent.keyDown(box, { key: "Enter", isComposing: true });
    fireEvent.keyDown(box, { key: "Enter", keyCode: 229 });
    fireEvent.keyDown(box, { key: "ArrowDown", isComposing: true });
    expect(clicked).not.toHaveBeenCalled();
    expect(opt).toHaveAttribute("aria-selected", "false");
    expect(box.value).toBe("かしま");
  });

  it("一致が 0 件のときは aria-expanded が false", () => {
    const { box } = show();
    fireEvent.change(box, { target: { value: "ぜったいにないくらぶ" } });
    expect(box).toHaveAttribute("aria-expanded", "false");
  });

  it("どのシーズンにもいない（移り先の無い）クラブは候補に入らない", () => {
    const catalog = buildSearchCatalog([entry("ghost", "まぼろしFC", "まぼろし"), entry("a1", "まぼろしJ1", "J1", "j1")], []);
    expect(catalog.map((c) => c.clubId)).toEqual(["a1"]);
  });

  it("候補が出ていても、狭い画面のドロワーの Tab は検索窓の次（セクションのリンク）へ進む（レビュー指摘の再発防止）", async () => {
    const { SiteLayout } = await import("@/components/SiteLayout");
    const { NARROW_QUERY } = await import("@/lib/media");
    vi.stubGlobal(
      "matchMedia",
      vi.fn((query: string) => ({ matches: query === NARROW_QUERY, media: query, addEventListener: vi.fn(), removeEventListener: vi.fn() })),
    );
    render(
      <SearchCatalogProvider catalog={real}>
        <SiteLayout sections={{ kind: "links", links: [{ section: "chart", href: "/j1" }] }} results={{ href: "/j1/results" }}>
          <p>本文</p>
        </SiteLayout>
      </SearchCatalogProvider>,
    );
    fireEvent.click(screen.getByRole("button", { name: "メニューを表示" }));
    const box = screen.getByRole("combobox", { name: "クラブを検索" });
    expect(box).toHaveFocus();
    fireEvent.change(box, { target: { value: "かしま" } });
    expect(options().length).toBeGreaterThan(0);
    fireEvent.keyDown(box, { key: "Tab" });
    expect(screen.getByRole("link", { name: "推移グラフ" })).toHaveFocus();
    vi.unstubAllGlobals();
  });

  it("読み仮名は clubs.json の全クラブにある", async () => {
    const { CLUB_KANA } = await import("@/lib/clubKana");
    const missing = (clubs as ClubEntry[]).filter((c) => !CLUB_KANA[c.clubId]).map((c) => c.clubId);
    expect(missing).toEqual([]);
  });
});
