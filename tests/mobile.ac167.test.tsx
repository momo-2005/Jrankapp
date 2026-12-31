import { readFileSync } from "node:fs";
import path from "node:path";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CategoryView } from "@/components/CategoryView";
import { getSeason } from "@/lib/data";
import { NARROW_QUERY } from "@/lib/media";
import { computeProgress } from "@/lib/standings";
import { narrowRules } from "./mobileCss";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn() }), usePathname: () => "/j1" }));

const css = readFileSync(path.join(process.cwd(), "app/globals.css"), "utf8");
/** 実データの J1（20 クラブ） */
const data = getSeason("j1");
const order = [...computeProgress(data).at(-1)!].sort((a, b) => a.rank - b.rank).map((r) => r.clubId);
const nameOf = (id: string) => data.clubs.find((c) => c.clubId === id)!.name;

function setWidth(narrow: boolean) {
  vi.stubGlobal(
    "matchMedia",
    vi.fn((query: string) => ({ matches: narrow && query === NARROW_QUERY, media: query, addEventListener: vi.fn(), removeEventListener: vi.fn() })),
  );
}

const sheetButton = () => screen.getByRole("button", { name: /^クラブを選ぶ / });
const dialog = () => screen.getByRole("dialog", { name: "表示するクラブ" });

beforeEach(() => {
  window.history.replaceState(null, "", "/j1");
  window.localStorage.clear();
});
afterEach(() => {
  vi.unstubAllGlobals();
  cleanup();
});

// AC167：クラブを選ぶパネル（spec「全画面共通：スマホの画面」のフェーズ 2）
describe("AC167 クラブを選ぶパネル", () => {
  it("760px 未満の /j1：グラフの種類のプルダウンと同じ行に「クラブを選ぶ 20/20」（初めは全クラブ）があり、以前のボタン「表示するクラブ」とグラフの横のパネルは無い", () => {
    setWidth(true);
    const { container } = render(<CategoryView data={data} />);
    expect(sheetButton()).toHaveTextContent("クラブを選ぶ 20/20");
    expect(sheetButton()).toHaveAttribute("aria-haspopup", "dialog");
    expect(sheetButton()).toHaveAttribute("aria-expanded", "false");
    expect(sheetButton().closest(".progress-controls")).toBe(container.querySelector(".progress-controls"));
    expect(within(container.querySelector<HTMLElement>(".progress-controls")!).getByRole("combobox", { name: "グラフの種類" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: /^表示するクラブ / })).toBeNull();
    expect(container.querySelector(".club-selector")).toBeNull();
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("押すとパネルが開き、全選択・全解除・閉じると、順位表の順に 20 クラブの行がある（「→」のリンクは無い）", () => {
    setWidth(true);
    render(<CategoryView data={data} />);
    fireEvent.click(sheetButton());
    expect(sheetButton()).toHaveAttribute("aria-expanded", "true");
    expect(dialog()).toHaveAttribute("aria-modal", "true");
    expect(sheetButton()).toHaveAttribute("aria-controls", dialog().id);
    for (const name of ["全選択", "全解除", "閉じる"]) expect(within(dialog()).getByRole("button", { name })).toBeTruthy();
    const boxes = within(dialog()).getAllByRole("checkbox");
    expect(boxes.map((b) => b.closest("label")!.textContent)).toEqual(order.map(nameOf));
    expect(boxes.filter((b) => (b as HTMLInputElement).checked)).toHaveLength(20);
    expect(within(dialog()).queryAllByRole("link")).toHaveLength(0);
    // 開いたら最初の部品（全選択）にフォーカスがある
    expect(document.activeElement).toBe(within(dialog()).getByRole("button", { name: "全選択" }));
  });

  it("行の文字を押すとチェックが切り替わり、すぐにグラフ（灰色の線の数）とボタンの数が変わる", () => {
    setWidth(true);
    const { container } = render(<CategoryView data={data} />);
    fireEvent.click(sheetButton());
    const seventh = nameOf(order[6]);
    fireEvent.click(within(dialog()).getByText(seventh));
    expect(within(dialog()).getByRole("checkbox", { name: seventh })).not.toBeChecked();
    expect(sheetButton()).toHaveTextContent("クラブを選ぶ 19/20");
    expect(container.querySelectorAll(".club-line-muted")).toHaveLength(1);
    fireEvent.click(within(dialog()).getByText(seventh));
    expect(within(dialog()).getByRole("checkbox", { name: seventh })).toBeChecked();
    expect(sheetButton()).toHaveTextContent("クラブを選ぶ 20/20");
    expect(container.querySelectorAll(".club-line-muted")).toHaveLength(0);
  });

  it.each([
    ["Esc", () => fireEvent.keyDown(document.activeElement!, { key: "Escape" })],
    ["×", () => fireEvent.click(within(dialog()).getByRole("button", { name: "閉じる" }))],
    ["幕", () => fireEvent.click(document.querySelector(".club-sheet-backdrop")!)],
  ])("%s で閉じて、「クラブを選ぶ」ボタンにフォーカスが戻る", (_, closeIt) => {
    setWidth(true);
    render(<CategoryView data={data} />);
    fireEvent.click(sheetButton());
    closeIt();
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(sheetButton()).toHaveAttribute("aria-expanded", "false");
    expect(document.activeElement).toBe(sheetButton());
  });

  it("開いている間は Tab でパネルの外へ出ない（最後の行から先頭の全選択へ戻る）", () => {
    setWidth(true);
    render(<CategoryView data={data} />);
    fireEvent.click(sheetButton());
    const boxes = within(dialog()).getAllByRole("checkbox");
    boxes.at(-1)!.focus();
    fireEvent.keyDown(boxes.at(-1)!, { key: "Tab" });
    expect(document.activeElement).toBe(within(dialog()).getByRole("button", { name: "全選択" }));
  });

  it("760px 以上ではグラフの横のパネル（「→」つき）が出る。ボタンの行は CSS で隠れる", () => {
    setWidth(false);
    const { container } = render(<CategoryView data={data} />);
    const panel = screen.getByRole("group", { name: "表示するクラブ" });
    expect(within(panel).getAllByRole("link", { name: /の詳細$/ })).toHaveLength(20);
    expect(container.querySelector(".progress-controls")!.contains(sheetButton())).toBe(true);
    const plain = css.replace(/\/\*[\s\S]*?\*\//g, "");
    expect(plain).toMatch(/\n\.progress-controls \{\s*display: none;\s*\}/);
  });

  it("globals.css：パネルは画面の下に固定し、高さは画面の 50% まで。行・ボタンは高さ 44px 以上。760px 未満ではグラフの横のパネルを隠す", () => {
    const plain = css.replace(/\/\*[\s\S]*?\*\//g, "");
    const rule = (selector: string) => plain.match(new RegExp(`\\n${selector.replace(/[.]/g, "\\.")} \\{([^}]*)\\}`))?.[1] ?? "";
    expect(rule(".club-sheet")).toMatch(/position:\s*fixed/);
    expect(rule(".club-sheet")).toMatch(/bottom:\s*0/);
    expect(rule(".club-sheet")).toMatch(/max-height:\s*50vh/);
    expect(rule(".club-sheet-row")).toMatch(/min-height:\s*44px/);
    expect(rule(".club-sheet-toggle")).toMatch(/min-height:\s*44px/);
    expect(rule(".club-sheet-action")).toMatch(/min-height:\s*44px/);
    expect(narrowRules(css).get(".club-selector")).toMatch(/display:\s*none/);
  });
});
