import { readFileSync } from "node:fs";
import path from "node:path";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SearchCatalogProvider } from "@/components/SearchCatalog";
import { SiteHeader } from "@/components/SiteHeader";
import clubs from "@/data/clubs.json";
import { buildSearchCatalog } from "@/lib/clubSearch";
import type { ClubEntry } from "@/lib/types";
import { narrowRules } from "./mobileCss";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn() }), usePathname: () => "/j1" }));

const css = readFileSync(path.join(process.cwd(), "app/globals.css"), "utf8");
const catalog = buildSearchCatalog(clubs as ClubEntry[], []);

function open() {
  render(
    <SearchCatalogProvider catalog={catalog}>
      <SiteHeader />
    </SearchCatalogProvider>,
  );
  const header = document.querySelector<HTMLElement>(".site-header")!;
  const toggle = within(header).getByRole("button", { name: "クラブを検索" });
  const box = within(header).getByRole("combobox", { name: "クラブを検索" });
  const wrap = document.getElementById("site-header-search")!;
  return { header, toggle, box, wrap };
}

afterEach(() => cleanup());

// AC161：検索のアイコン（spec「全画面共通：スマホの画面」のフェーズ 1）
describe("AC161 検索のアイコン", () => {
  it("ヘッダーに読み上げ名「クラブを検索」の虫めがねのボタンがあり、初めは検索窓が閉じている（aria-expanded=false）", () => {
    const { toggle, wrap } = open();
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    expect(toggle).toHaveAttribute("aria-controls", "site-header-search");
    expect(wrap).not.toHaveClass("is-open");
  });

  it("押すと検索窓が開き、入力欄にフォーカスがあり、「かしま」で鹿島アントラーズが出る", () => {
    const { toggle, box, wrap } = open();
    fireEvent.click(toggle);
    expect(wrap).toHaveClass("is-open");
    expect(toggle).toHaveAttribute("aria-expanded", "true");
    expect(document.activeElement).toBe(box);
    fireEvent.change(box, { target: { value: "かしま" } });
    expect(screen.getAllByRole("option").map((o) => o.textContent)).toContainEqual(expect.stringContaining("鹿島アントラーズ"));
  });

  it("×（読み上げ名「検索を閉じる」）で閉じて、虫めがねのボタンにフォーカスが戻る", () => {
    const { toggle, wrap } = open();
    fireEvent.click(toggle);
    fireEvent.click(screen.getByRole("button", { name: "検索を閉じる" }));
    expect(wrap).not.toHaveClass("is-open");
    expect(document.activeElement).toBe(toggle);
  });

  it("Esc：候補が出ている間は候補だけを閉じ、もう一度の Esc で検索窓を閉じてボタンへ戻る", () => {
    const { toggle, box, wrap } = open();
    fireEvent.click(toggle);
    fireEvent.change(box, { target: { value: "かしま" } });
    fireEvent.keyDown(box, { key: "Escape" });
    expect(screen.queryAllByRole("option").filter((o) => !o.closest("[hidden]"))).toHaveLength(0);
    expect(wrap).toHaveClass("is-open");
    fireEvent.keyDown(box, { key: "Escape" });
    expect(wrap).not.toHaveClass("is-open");
    expect(document.activeElement).toBe(toggle);
  });

  it("日本語入力の変換中の Esc（isComposing）では検索窓を閉じない", () => {
    const { toggle, box, wrap } = open();
    fireEvent.click(toggle);
    fireEvent.keyDown(box, { key: "Escape", isComposing: true });
    expect(wrap).toHaveClass("is-open");
    fireEvent.keyDown(box, { key: "Escape", keyCode: 229 });
    expect(wrap).toHaveClass("is-open");
  });

  it("開いている間は虫めがねのボタンを Tab で止まらないようにする（tabIndex=-1）", () => {
    const { toggle } = open();
    expect(toggle).not.toHaveAttribute("tabindex");
    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute("tabindex", "-1");
  });

  it("候補を選んで移ると閉じる（入力も空になる）", () => {
    const { toggle, box, wrap } = open();
    fireEvent.click(toggle);
    fireEvent.change(box, { target: { value: "かしま" } });
    const option = screen.getAllByRole("option").find((o) => o.textContent?.includes("鹿島アントラーズ"))!;
    option.addEventListener("click", (event) => event.preventDefault());
    fireEvent.click(option);
    expect(wrap).not.toHaveClass("is-open");
    expect((box as HTMLInputElement).value).toBe("");
  });

  it("globals.css：760px 以上はボタンと × を隠し、max-width: 759px の中では検索窓を隠して、開いたときだけヘッダーに重ねて出す", () => {
    const plain = css.replace(/\/\*[\s\S]*?\*\//g, "");
    expect(plain).toMatch(/\n\.site-search-toggle,\n\.site-search-close \{\s*display: none;\s*\}/);
    const rules = narrowRules(css);
    expect(rules.get(".site-search-toggle")).toMatch(/display:\s*inline-grid/);
    expect(rules.get(".site-search-toggle")).toMatch(/width:\s*44px/);
    expect(rules.get(".site-search-toggle")).toMatch(/height:\s*44px/);
    expect(rules.get(".site-header-search")).toMatch(/display:\s*none/);
    expect(rules.get(".site-header-search.is-open")).toMatch(/display:\s*flex/);
    expect(rules.get(".site-header-search.is-open")).toMatch(/position:\s*absolute/);
  });
});
