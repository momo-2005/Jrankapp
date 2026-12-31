import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CategoryPageBody } from "@/components/CategoryPageBody";
import { SiteHeader } from "@/components/SiteHeader";
import { getSeason } from "@/lib/data";
import { NARROW_QUERY, NAV_NARROW_QUERY } from "@/lib/media";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn() }), usePathname: () => "/j1" }));

/** 760px 未満（ナビゲーションをまとめる 960px 未満も同時に当てはまる）かどうか */
function setWidth(narrow: boolean) {
  vi.stubGlobal(
    "matchMedia",
    vi.fn((query: string) => ({
      matches: narrow && (query === NARROW_QUERY || query === NAV_NARROW_QUERY),
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })),
  );
}

/** 読み上げから外したもの（aria-hidden）を除いた、目に見える文字 */
function visibleText(el: Element): string {
  return [...el.childNodes]
    .map((n) => (n.nodeType === Node.TEXT_NODE ? n.textContent : n instanceof Element && n.getAttribute("aria-hidden") !== "true" ? visibleText(n) : ""))
    .join("")
    .trim();
}

/** 文字の無い（アイコンだけの）ボタンのうち、aria-label の無いもの */
const unlabeledIconButtons = () =>
  [...document.querySelectorAll("button")].filter((b) => visibleText(b) === "" && !b.getAttribute("aria-label")?.trim()).map((b) => b.outerHTML.slice(0, 80));

beforeEach(() => window.history.replaceState(null, "", "/j1"));
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

// AC175：アイコンだけのボタンの読み上げ名（spec「全画面共通：スマホの画面」のフェーズ 4）
describe("AC175 アイコンだけのボタンの読み上げ名", () => {
  it("ヘッダー：3 本線（メニューを表示／隠す）・虫めがね（クラブを検索）・検索を閉じる× に aria-label がある", () => {
    setWidth(true);
    render(<SiteHeader />);
    const menu = document.querySelector(".site-menu-toggle")!;
    expect(menu).toHaveAttribute("aria-label", "メニューを表示");
    fireEvent.click(menu);
    expect(menu).toHaveAttribute("aria-label", "メニューを隠す");
    fireEvent.click(menu);

    expect(document.querySelector(".site-search-toggle")).toHaveAttribute("aria-label", "クラブを検索");
    fireEvent.click(document.querySelector(".site-search-toggle")!);
    expect(document.querySelector(".site-search-close")).toHaveAttribute("aria-label", "検索を閉じる");
    expect(unlabeledIconButtons()).toEqual([]);
  });

  it("760px 未満の /j1：「…」（共有・ダウンロード）と、クラブを選ぶパネルの×（閉じる）に aria-label がある", () => {
    setWidth(true);
    render(<CategoryPageBody data={getSeason("j1")} />);
    expect(document.querySelector(".share-toggle")).toHaveAttribute("aria-label", "共有・ダウンロード");
    fireEvent.click(screen.getByRole("button", { name: /クラブを選ぶ/ }));
    expect(document.querySelector(".club-sheet-close")).toHaveAttribute("aria-label", "閉じる");
    expect(unlabeledIconButtons()).toEqual([]);
  });

  it("760px 以上の /j1：共有のボタンに aria-label「共有」があり、アイコンだけで名前の無いボタンは無い", () => {
    setWidth(false);
    render(
      <>
        <SiteHeader />
        <CategoryPageBody data={getSeason("j1")} />
      </>,
    );
    expect(document.querySelector(".share-toggle")).toHaveAttribute("aria-label", "共有");
    expect(unlabeledIconButtons()).toEqual([]);
  });
});
