import { readFileSync } from "node:fs";
import path from "node:path";
import { render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { CategoryPageBody } from "@/components/CategoryPageBody";
import { seasonFor } from "./uiFixture";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn() }) }));
vi.mock("@/lib/data", () => ({ getAnySeason: () => undefined }));

function narrowCss(): string {
  const css = readFileSync(path.join(process.cwd(), "app/globals.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
  const blocks: string[] = [];
  for (const m of css.matchAll(/@media \(max-width: 759px\)\s*\{/g)) {
    let depth = 1;
    let i = m.index! + m[0].length;
    const start = i;
    for (; i < css.length && depth > 0; i++) depth += css[i] === "{" ? 1 : css[i] === "}" ? -1 : 0;
    blocks.push(css.slice(start, i - 1));
  }
  return blocks.join("\n");
}
const ruleIn = (text: string, selector: string) =>
  [...text.matchAll(/([^{}]+)\{([^}]*)\}/g)]
    .filter((m) => m[1].trim() === selector)
    .map((m) => m[2])
    .join("\n");

// AC103：画面 1 のスマホの並び
describe("AC103 画面 1 のスマホの並び", () => {
  it("見出しの行に見出し・シーズン選択・共有のボタンがこの順にあり、ダウンロードの行には共有のボタンが無い", () => {
    window.history.replaceState(null, "", "/j1");
    const { container } = render(<CategoryPageBody data={seasonFor("j1")} />);
    const head = container.querySelector<HTMLElement>(".category-page > .page-head")!;
    const order = [
      within(head).getByRole("heading", { level: 1 }),
      within(head).getByRole("combobox"),
      within(head).getByRole("button", { name: "共有" }),
    ];
    for (let i = 1; i < order.length; i++) {
      expect(order[i - 1].compareDocumentPosition(order[i]) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    }
    expect(within(container.querySelector<HTMLElement>(".page-actions")!).queryByRole("button", { name: "共有" })).toBeNull();
    expect(screen.getAllByRole("button", { name: "共有" })).toHaveLength(1);
    // セクションも .category-page の直下にある（order で並べ替えられるように）
    expect(container.querySelector(".category-page > .section-panels")).not.toBeNull();
    expect(container.querySelector(".category-page > .page-actions")).not.toBeNull();
    expect(container.querySelector(".category-page > .updated-at")).not.toBeNull();
  });

  it("狭い画面の CSS：セクションを先に、お気に入り・最終更新・ダウンロード・振り返りをその下へこの順に回す", () => {
    const narrow = narrowCss();
    expect(ruleIn(narrow, ".category-page")).toMatch(/display:\s*flex;/);
    expect(ruleIn(narrow, ".category-page")).toMatch(/flex-direction:\s*column;/);
    const orderOf = (sel: string) => Number(ruleIn(narrow, sel).match(/order:\s*(\d+);/)?.[1] ?? NaN);
    expect(orderOf(".category-page > .section-panels")).toBe(1);
    const rest = [".favorite-next", ".updated-at", ".page-actions", ".season-review"].map((c) => orderOf(`.category-page > ${c}`));
    expect(rest[0]).toBeGreaterThanOrEqual(2);
    for (let i = 1; i < rest.length; i++) expect(rest[i]).toBeGreaterThan(rest[i - 1]);
    expect(ruleIn(narrow, ".page-head h1")).toMatch(/font-size:\s*1\.25rem;/);
    expect(ruleIn(narrow, ".category-page .season-select .season-select-label")).toMatch(/clip-path:\s*inset\(50%\);/);
  });

  it("「シーズン」の文字は読み上げ名に残る", () => {
    render(<CategoryPageBody data={seasonFor("j1")} />);
    expect(screen.getByRole("combobox", { name: "シーズン" })).toBeInTheDocument();
  });
});
