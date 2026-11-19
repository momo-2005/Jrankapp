import { render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const replace = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace }), usePathname: () => "/" }));
vi.mock("next/server", () => ({ connection: vi.fn(async () => {}) }));

const { default: Home } = await import("@/app/page");

/** 2026-11-20 19:30（JST） */
const NOW = new Date("2026-11-20T10:30:00Z");

const open = async (date?: string) =>
  render(await Home({ searchParams: Promise.resolve(date === undefined ? {} : { date }) } as never));

const dateNav = () => screen.getByRole("navigation", { name: "日付の切り替え" });

// AC79：ホームページと日付の切り替え
describe("AC79 ホームページと日付の切り替え", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(NOW);
    replace.mockClear();
    window.localStorage.clear();
    window.sessionStorage.clear();
  });
  afterEach(() => {
    vi.useRealTimers();
    window.localStorage.clear();
  });

  it("/ を開いてもリダイレクトされず、見出し・日付の切り替え・カレンダー・試合の一覧・順位推移を見る がこの順に出る", async () => {
    const { container } = await open();
    expect(replace).not.toHaveBeenCalled();
    expect(screen.getByRole("heading", { level: 1, name: "ホーム" })).toBeInTheDocument();

    const home = container.querySelector(".home")!;
    const order = [
      home.querySelector("h1"),
      dateNav(),
      screen.getByRole("button", { name: "カレンダー" }),
      screen.getByRole("heading", { level: 2, name: "11/20(金)の試合" }),
      screen.getByRole("heading", { level: 2, name: "順位推移を見る" }),
    ];
    for (let i = 1; i < order.length; i++) {
      expect(order[i - 1]!.compareDocumentPosition(order[i]!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    }
  });

  it("今日：真ん中に「2026/11/20(金)」と「今日」、左右に前の日・次の日へのリンクがあり、「今日に戻る」は無い", async () => {
    await open();
    const nav = dateNav();
    expect(nav.querySelector(".home-date-current")).toHaveTextContent("2026/11/20(金)今日");
    const prev = within(nav).getByRole("link", { name: "前の日 11/19(木)" });
    expect(prev).toHaveAttribute("href", "/?date=2026-11-19");
    expect(prev).toHaveTextContent("‹ 11/19(木)");
    expect(within(nav).getByRole("link", { name: "次の日 11/21(土)" })).toHaveAttribute("href", "/?date=2026-11-21");
    expect(screen.queryByRole("link", { name: "今日に戻る" })).toBeNull();
  });

  it("/?date=2026-11-21：「今日」の印が無く、前の日のリンク先は /、「今日に戻る」がある", async () => {
    await open("2026-11-21");
    const nav = dateNav();
    expect(nav.querySelector(".home-date-current")).toHaveTextContent(/^2026\/11\/21\(土\)$/);
    expect(within(nav).getByRole("link", { name: "前の日 11/20(金)" })).toHaveAttribute("href", "/");
    expect(screen.getByRole("link", { name: "今日に戻る" })).toHaveAttribute("href", "/");
  });

  it.each(["2026-02-30", "abc", "9999-12-31", "0100-01-01"])("date=%s のときは今日として出る", async (date) => {
    await open(date);
    expect(dateNav().querySelector(".home-date-current")).toHaveTextContent("2026/11/20(金)今日");
  });

  it("/?date=2026-12-31 の次の日は /?date=2027-01-01", async () => {
    await open("2026-12-31");
    expect(within(dateNav()).getByRole("link", { name: "次の日 1/1(金)" })).toHaveAttribute("href", "/?date=2027-01-01");
  });

  it("「順位推移を見る」に J1・J2・J3 の画面 1 へのリンクがある", async () => {
    await open();
    const section = screen.getByRole("region", { name: "順位推移を見る" });
    for (const c of ["j1", "j2", "j3"]) {
      expect(within(section).getByRole("link", { name: c.toUpperCase() })).toHaveAttribute("href", `/${c}`);
    }
  });

  it("お気に入りのカードと見出し「お気に入りクラブ」は無い", async () => {
    window.localStorage.setItem("jrank:favorites", JSON.stringify(["sendai", "kashima"]));
    const { container } = await open();
    expect(container.querySelector(".home-favorite-card")).toBeNull();
    expect(screen.queryByRole("heading", { name: "お気に入りクラブ" })).toBeNull();
  });

  it("サイドバーが出て、検索窓・J1 の 5 つのセクション・対戦表・データを比較へのリンクがあり、どれも aria-current が無い", async () => {
    await open();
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
});
