import { readFileSync } from "node:fs";
import path from "node:path";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { CategoryView } from "@/components/CategoryView";
import { getSeason } from "@/lib/data";
import { narrowRules } from "./mobileCss";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn() }), usePathname: () => "/j1/standings" }));

const css = readFileSync(path.join(process.cwd(), "app/globals.css"), "utf8");
const data = getSeason("j1");

/** 760px 未満で、「詳細」を押していないときにも見える列（.col-extra でない列）の見出し */
const compactHeaders = (table: HTMLElement) =>
  within(table)
    .getAllByRole("columnheader")
    .filter((th) => !th.classList.contains("col-extra"))
    .map((th) => [th.textContent, th.getAttribute("data-short")]);

beforeEach(() => window.history.replaceState(null, "", "/j1/standings"));

// AC168：順位表を短くする（spec「全画面共通：スマホの画面」のフェーズ 3）
describe("AC168 順位表を短くする", () => {
  it("「.col-extra」でない列は 順位・クラブ・勝ち点・試合・得失点差 の 5 つ（列の順は広い画面と同じ）。得失点差の見出しは data-short が「得失差」", () => {
    const { container } = render(<CategoryView data={data} section="standings" />);
    const table = container.querySelector<HTMLElement>(".standings table")!;
    expect(compactHeaders(table)).toEqual([
      ["順位", null],
      ["クラブ", null],
      ["勝ち点", null],
      ["試合", null],
      ["得失点差", "得失差"],
    ]);
    // 各行のセルも同じ 5 つだけが .col-extra でない
    for (const row of within(table).getAllByRole("row").slice(1)) {
      expect([...row.children].filter((td) => !td.classList.contains("col-extra"))).toHaveLength(5);
    }
  });

  it("「詳細」ボタン（aria-pressed=false）を押すと .is-detailed が付き（true）、もう一度押すと戻る", () => {
    const { container } = render(<CategoryView data={data} section="standings" />);
    const button = screen.getByRole("button", { name: "詳細" });
    const section = container.querySelector(".standings")!;
    expect(button).toHaveAttribute("aria-pressed", "false");
    expect(section).not.toHaveClass("is-detailed");
    fireEvent.click(button);
    expect(button).toHaveAttribute("aria-pressed", "true");
    expect(section).toHaveClass("is-detailed");
    fireEvent.click(button);
    expect(button).toHaveAttribute("aria-pressed", "false");
    expect(section).not.toHaveClass("is-detailed");
    // URL は変えない
    expect(window.location.search).toBe("");
  });

  it("globals.css：max-width: 759px の中で、詳細でないときだけ .col-extra を隠し、得失点差の見出しを data-short で出す。760px 以上は「詳細」ボタンを隠す", () => {
    const rules = narrowRules(css);
    expect(rules.get(".standings:not(.is-detailed) .col-extra")).toMatch(/display:\s*none/);
    expect(rules.get(".standings th[data-short] .th-label")).toMatch(/display:\s*none/);
    expect(rules.get(".standings th[data-short]::after")).toMatch(/content:\s*attr\(data-short\)/);
    expect(rules.get(".standings-tools")).toMatch(/display:\s*flex/);
    expect(rules.get(".standings-detail-toggle")).toMatch(/min-height:\s*44px/);
    const outside = css.replace(/\/\*[\s\S]*?\*\//g, "").replace(/@media \(max-width: 759px\) \{[\s\S]*?\n\}/g, "");
    expect(outside).toMatch(/\n\.standings-tools \{\s*display: none;\s*\}/);
    expect(outside).not.toMatch(/col-extra/);
  });
});
