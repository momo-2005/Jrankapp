import { render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { clubMatchRows, clubSummary, formatKickoff } from "@/lib/clubDetail";
import { getSeason } from "@/lib/data";
import { FAVORITES_KEY } from "@/lib/favorites";
import { goalDiffLabel } from "@/lib/home";

const replace = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace }), usePathname: () => "/" }));
vi.mock("next/server", () => ({ connection: vi.fn(async () => {}) }));

const { default: Home } = await import("@/app/page");

const GUIDE = "クラブ詳細のクラブ名の右にある ☆ を押すと、ここに順位と次の試合が出ます。";

const favoritesSection = () => screen.getByRole("region", { name: "お気に入りクラブ" });
const cards = () => Array.from(favoritesSection().querySelectorAll<HTMLElement>(".home-favorite-card"));

// AC79：ホームページとお気に入りクラブ
describe("AC79 ホームページとお気に入りクラブ", () => {
  beforeEach(() => {
    replace.mockClear();
    window.localStorage.clear();
  });
  afterEach(() => {
    vi.restoreAllMocks();
    window.localStorage.clear();
  });

  it("/ を開いてもリダイレクトされず、見出し「ホーム」と 3 つの欄がこの順に出る", async () => {
    render(await Home());
    expect(replace).not.toHaveBeenCalled();
    expect(screen.getByRole("heading", { level: 1, name: "ホーム" })).toBeInTheDocument();
    const h2 = screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent ?? "");
    expect(h2).toHaveLength(3);
    expect(h2[0]).toMatch(/^今日の試合（\d{1,2}\/\d{1,2}\(.\)）$/);
    expect(h2.slice(1)).toEqual(["お気に入りクラブ", "順位推移を見る"]);
  });

  it("「順位推移を見る」に J1・J2・J3 の画面 1 へのリンクがある", async () => {
    render(await Home());
    const section = screen.getByRole("region", { name: "順位推移を見る" });
    for (const c of ["j1", "j2", "j3"]) {
      expect(within(section).getByRole("link", { name: c.toUpperCase() })).toHaveAttribute("href", `/${c}`);
    }
  });

  it("サイドバーが出て、検索窓・J1 の 5 つのセクション・対戦表・データを比較へのリンクがあり、どれも aria-current が無い", async () => {
    window.sessionStorage.clear();
    render(await Home());
    const nav = screen.getByRole("navigation", { name: "サイトのメニュー" });
    expect(within(nav).getByRole("combobox", { name: "クラブを検索" })).toBeInTheDocument();
    const expected: [string, string][] = [
      ["推移グラフ", "/j1"],
      ["順位表", "/j1?section=standings"],
      ["試合結果", "/j1?section=results"],
      ["次節", "/j1?section=next"],
      ["攻撃と守備", "/j1?section=scatter"],
      ["対戦表", "/j1/results"],
      ["データを比較", "/compare"],
    ];
    for (const [name, href] of expected) {
      const link = within(nav).getByRole("link", { name });
      expect(link).toHaveAttribute("href", href);
      expect(link).not.toHaveAttribute("aria-current");
    }
  });

  it("過去シーズンにだけいるクラブは出さず、現行シーズンのクラブを登録順にカードで出す", async () => {
    window.localStorage.setItem(FAVORITES_KEY, JSON.stringify(["old-club", "sendai", "kashima"]));
    render(await Home());
    expect(cards().map((c) => c.dataset.clubId)).toEqual(["sendai", "kashima"]);
    expect(within(favoritesSection()).queryByText(GUIDE)).toBeNull();
  });

  it("sendai のカードに、画面 3 の要約と同じ順位・勝ち点・成績・次の試合が出る", async () => {
    window.localStorage.setItem(FAVORITES_KEY, JSON.stringify(["sendai"]));
    render(await Home());
    const card = cards()[0];

    const data = getSeason("j2");
    const summary = clubSummary(data, "sendai", clubMatchRows(data, "sendai"));
    const s = summary.standing!;

    expect(within(card).getByRole("link", { name: data.clubs.find((c) => c.clubId === "sendai")!.name })).toHaveAttribute(
      "href",
      "/j2/clubs/sendai",
    );
    expect(card).toHaveTextContent("J2");
    expect(card).toHaveTextContent(`${s.rank}位・勝ち点${s.points}`);
    expect(card).toHaveTextContent(
      `${s.played}試合 ${s.won}勝${s.drawn}分${s.lost}敗 得失点差 ${goalDiffLabel(s.goalDiff)}`,
    );
    const next = summary.next;
    if (next) {
      expect(card).toHaveTextContent(
        `次の試合：第${next.match.round}節 ${formatKickoff(next.match.kickoff)} ${next.isHome ? "H" : "A"} ${next.opponent!.name}`,
      );
      expect(within(card).getByRole("link", { name: next.opponent!.name })).toHaveAttribute(
        "href",
        `/j2/clubs/${next.opponent!.clubId}`,
      );
    } else {
      expect(card).toHaveTextContent("次の試合：未定");
    }
  });

  it("得失点差は 0 より大きければ + を付ける", () => {
    expect(goalDiffLabel(3)).toBe("+3");
    expect(goalDiffLabel(0)).toBe("0");
    expect(goalDiffLabel(-2)).toBe("-2");
  });

  it("お気に入りが無いときはカードが無く、案内が出る", async () => {
    render(await Home());
    expect(cards()).toHaveLength(0);
    expect(within(favoritesSection()).getByText(GUIDE)).toBeInTheDocument();
  });

  it("JSON として読めないときはカードが無く、案内が出る", async () => {
    window.localStorage.setItem(FAVORITES_KEY, "{not json");
    render(await Home());
    expect(cards()).toHaveLength(0);
    expect(within(favoritesSection()).getByText(GUIDE)).toBeInTheDocument();
  });

  it("localStorage が読めない（例外）ときもエラーにせず、案内が出る", async () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("SecurityError");
    });
    render(await Home());
    expect(cards()).toHaveLength(0);
    expect(within(favoritesSection()).getByText(GUIDE)).toBeInTheDocument();
  });
});
