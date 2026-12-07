import { readFileSync } from "node:fs";
import path from "node:path";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SiteHeader } from "@/components/SiteHeader";
import { NAV_NARROW_QUERY } from "@/lib/media";

const nav = vi.hoisted(() => ({ pathname: "/" }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn() }), usePathname: () => nav.pathname }));

const css = readFileSync(path.join(process.cwd(), "app/globals.css"), "utf8");
const source = (file: string) => readFileSync(path.join(process.cwd(), file), "utf8");

/** 画面幅を決める（960px 未満なら narrow） */
function setWidth(narrow: boolean) {
  vi.stubGlobal(
    "matchMedia",
    vi.fn((query: string) => ({ matches: narrow && query === NAV_NARROW_QUERY, media: query, addEventListener: vi.fn(), removeEventListener: vi.fn() })),
  );
}

function open(pathname: string) {
  nav.pathname = pathname;
  return render(<SiteHeader />);
}

/** ヘッダーのナビゲーションの [文字, href, aria-current] */
function navLinks(): [string, string | null, string | null][] {
  const menu = screen.getByRole("navigation", { name: "サイトのメニュー" });
  return within(menu)
    .getAllByRole("link")
    .map((a) => [a.textContent ?? "", a.getAttribute("href"), a.getAttribute("aria-current")]);
}

/** aria-current の付いている項目の [文字, 値] */
const currentOf = () => navLinks().filter(([, , current]) => current !== null).map(([name, , current]) => [name, current]);

beforeEach(() => setWidth(false));
afterEach(() => {
  vi.unstubAllGlobals();
  cleanup();
});

// AC133：ヘッダーのナビゲーション
describe("AC133 ヘッダーのナビゲーション", () => {
  it("960px 以上の /j2/standings：6 つのリンクがこの順に並び、「J2」だけが aria-current=true", () => {
    open("/j2/standings");
    expect(navLinks()).toEqual([
      ["日程・結果", "/schedule", null],
      ["J1", "/j1", null],
      ["J2", "/j2", "true"],
      ["J3", "/j3", null],
      ["カップ戦", "/cups/emperors", null],
      ["データを比較", "/compare", null],
    ]);
  });

  it.each([
    ["/j2", [["J2", "page"]]],
    ["/seasons/2025/j2/clubs/j2aa", [["J2", "true"]]],
    ["/seasons/2025/j2/results", [["J2", "true"]]],
    ["/cups/acle/seasons/2024-2025", [["カップ戦", "true"]]],
    ["/cups/emperors", [["カップ戦", "page"]]],
    ["/schedule", [["日程・結果", "page"]]],
    ["/compare", [["データを比較", "page"]]],
    ["/settings", []],
    ["/privacy", []],
  ])("%s の今いる場所の印", (pathname, expected) => {
    open(pathname);
    expect(currentOf()).toEqual(expected);
  });

  it("ナビゲーションの右に検索窓と、アイコンだけのリンク「設定」がある", () => {
    open("/j1");
    const header = document.querySelector<HTMLElement>(".site-header")!;
    const menu = screen.getByRole("navigation", { name: "サイトのメニュー" });
    const search = within(header).getByRole("combobox", { name: "クラブを検索" });
    const settings = within(header).getByRole("link", { name: "設定" });
    expect(settings).toHaveAttribute("href", "/settings");
    // 中身は aria-hidden のアイコンだけ
    expect(settings.textContent).toBe("");
    expect(settings.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
    expect(menu.compareDocumentPosition(search) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(search.compareDocumentPosition(settings) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("サブタイトル・サイドバー・「メニューを表示」は無い", () => {
    open("/j1");
    expect(screen.queryByText("Jリーグ 勝ち点・順位推移")).toBeNull();
    expect(document.querySelector(".site-sidebar")).toBeNull();
    expect(screen.queryByRole("button", { name: "メニューを表示" })).toBeNull();
  });

  it("ヘッダーはルートの layout にあり（404 のページにも出る）、サイドバーの部品はどこにも無い", () => {
    expect(source("app/layout.tsx")).toContain("<SiteHeader />");
    for (const file of ["app/not-found.tsx", "components/CategoryView.tsx", "components/HomeView.tsx", "components/CupPageBody.tsx", "components/ClubPageBody.tsx", "components/ResultsPageBody.tsx", "app/compare/page.tsx", "app/settings/page.tsx", "app/privacy/page.tsx"]) {
      expect(source(file)).not.toMatch(/SidebarLayout|SiteLayout|site-sidebar/);
    }
    expect(css).not.toContain(".site-sidebar");
  });
});

// AC134：狭い画面のドロワー
describe("AC134 狭い画面のドロワー", () => {
  beforeEach(() => setWidth(true));

  const toggle = () => screen.getByRole("button", { name: /メニューを(表示|隠す)/ });
  const drawer = () => document.getElementById("site-drawer");

  it("960px 未満ではナビゲーション・設定がヘッダーに無く（検索窓は残る。AC147）、左端に「メニューを表示」", () => {
    open("/j1");
    const header = document.querySelector<HTMLElement>(".site-header")!;
    expect(within(header).queryByRole("navigation")).toBeNull();
    expect(within(header).queryByRole("link", { name: "設定" })).toBeNull();
    expect(header.firstElementChild).toBe(toggle());
    expect(toggle()).toHaveAccessibleName("メニューを表示");
    expect(toggle()).toHaveAttribute("aria-expanded", "false");
    expect(drawer()).toBeNull();
  });

  it("押すと開いてドロワーにフォーカスが移り、中身は 日程・結果・J1・J2・J3・カップ戦・データを比較・設定 の順", () => {
    open("/j1");
    fireEvent.click(toggle());
    expect(toggle()).toHaveAttribute("aria-expanded", "true");
    expect(toggle()).toHaveAccessibleName("メニューを隠す");
    expect(drawer()).toHaveFocus();
    const items = [...drawer()!.querySelectorAll<HTMLElement>("input, a")].map((el) =>
      el.tagName === "INPUT" ? el.getAttribute("aria-label") ?? el.getAttribute("placeholder") : el.textContent,
    );
    expect(items).toEqual(["日程・結果", "J1", "J2", "J3", "カップ戦", "データを比較", "設定"]);
    expect(within(drawer()!).getByRole("link", { name: "J1" })).toHaveAttribute("aria-current", "page");
  });

  it("Tab / Shift+Tab はドロワーの中だけを回る", () => {
    open("/j1");
    fireEvent.click(toggle());
    const focusables = [...drawer()!.querySelectorAll<HTMLElement>("a[href], button, input")];
    focusables.at(-1)!.focus();
    fireEvent.keyDown(drawer()!, { key: "Tab" });
    expect(focusables[0]).toHaveFocus();
    fireEvent.keyDown(drawer()!, { key: "Tab", shiftKey: true });
    expect(focusables.at(-1)).toHaveFocus();
  });

  it("暗い幕・項目・Esc のどれでも閉じ、Esc のときはボタンにフォーカスが戻る", () => {
    open("/j1");
    fireEvent.click(toggle());
    fireEvent.click(document.querySelector(".site-drawer-backdrop")!);
    expect(drawer()).toBeNull();

    fireEvent.click(toggle());
    fireEvent.click(within(drawer()!).getByRole("link", { name: "J2" }));
    expect(drawer()).toBeNull();

    fireEvent.click(toggle());
    fireEvent.keyDown(document, { key: "Escape" });
    expect(drawer()).toBeNull();
    expect(toggle()).toHaveFocus();
    expect(toggle()).toHaveAttribute("aria-expanded", "false");
  });

  it("スワイプでは開かず、開いた状態で左へスワイプしても閉じない。overscroll-behavior-x の指定も無い", () => {
    open("/j1");
    const swipe = (from: number, to: number) =>
      act(() => {
        fireEvent.touchStart(document.body, { touches: [{ clientX: from, clientY: 300 }] });
        fireEvent.touchMove(document.body, { touches: [{ clientX: to, clientY: 300 }] });
        fireEvent.touchEnd(document.body, { changedTouches: [{ clientX: to, clientY: 300 }] });
      });
    swipe(100, 180);
    expect(drawer()).toBeNull();
    fireEvent.click(toggle());
    swipe(180, 100);
    expect(drawer()).not.toBeNull();
    expect(css).not.toContain("overscroll-behavior-x");
  });

  it("ドロワーと幕はヘッダーの下から出るので、開いている間もボタンが隠れず、もう一度押すと閉じる（レビュー指摘の再発防止）", () => {
    open("/j1");
    const header = document.querySelector<HTMLElement>(".site-header")!;
    vi.spyOn(header, "getBoundingClientRect").mockReturnValue({ bottom: 66 } as DOMRect);
    fireEvent.click(toggle());
    expect(drawer()!.style.top).toBe("66px");
    expect(document.querySelector<HTMLElement>(".site-drawer-backdrop")!.style.top).toBe("66px");
    fireEvent.click(toggle());
    expect(drawer()).toBeNull();
  });

  it("開いたままページが変わる（ブラウザの「戻る」など）と閉じる", () => {
    const { rerender } = open("/j1");
    fireEvent.click(toggle());
    nav.pathname = "/j2";
    rerender(<SiteHeader />);
    expect(drawer()).toBeNull();
    expect(toggle()).toHaveAttribute("aria-expanded", "false");
  });

  it("960px 以上ではボタンもドロワーも無い", () => {
    setWidth(false);
    open("/j1");
    expect(screen.queryByRole("button", { name: "メニューを表示" })).toBeNull();
    expect(drawer()).toBeNull();
  });
});

// AC147：狭い画面でもヘッダーに検索窓
describe("AC147 狭い画面でもヘッダーに検索窓", () => {
  beforeEach(() => setWidth(true));

  it("ヘッダーに メニューを表示・TableTrace・検索窓 がこの順に並び、ドロワーの中に検索窓は無い", () => {
    open("/j1");
    const header = document.querySelector<HTMLElement>(".site-header")!;
    const toggle = within(header).getByRole("button", { name: "メニューを表示" });
    const title = within(header).getByRole("link", { name: "TableTrace" });
    const search = within(header).getByRole("combobox", { name: "クラブを検索" });
    expect(toggle.compareDocumentPosition(title) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(title.compareDocumentPosition(search) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    fireEvent.click(toggle);
    expect(within(document.getElementById("site-drawer")!).queryByRole("combobox")).toBeNull();
  });

  it("globals.css：959px 以下で検索窓は最大 200px、候補の一覧は右端そろえで min(320px, 100vw − 32px)", () => {
    const narrow = [...css.replace(/\/\*[\s\S]*?\*\//g, "").matchAll(/@media \(max-width: 959px\) \{([\s\S]*?)\n\}/g)].map((m) => m[1]).join("\n");
    expect(narrow).toMatch(/\.site-header-search \{[^}]*max-width: 200px;/);
    expect(narrow).toMatch(/\.club-search-list,\s*\.club-search-empty \{[^}]*left: auto;[^}]*right: 0;[^}]*width: min\(320px, calc\(100vw - 32px\)\);/);
    // 元の left: 0 より後ろで上書きする
    expect(css.lastIndexOf("width: min(320px, calc(100vw - 32px))")).toBeGreaterThan(css.indexOf(".club-search-list,\n.club-search-empty {"));
  });
});
