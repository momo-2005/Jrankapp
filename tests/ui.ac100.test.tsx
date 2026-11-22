import { readFileSync } from "node:fs";
import path from "node:path";
import { render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { HomeView } from "@/components/HomeView";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn() }) }));

const css = readFileSync(path.join(process.cwd(), "app/globals.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
const rule = (selector: string) =>
  [...css.matchAll(/([^{}]+)\{([^}]*)\}/g)]
    .filter((m) => m[1].trim() === selector)
    .map((m) => m[2])
    .join("\n");

// AC100：日程・結果のカレンダーは見出しの横
describe("AC100 日程・結果のカレンダーは見出しの横", () => {
  it("見出しの行に h1「日程・結果」があり、そのすぐ右にカレンダーのボタン。日付の切り替えの中には無い", () => {
    const { container } = render(<HomeView today="2026-11-20" selected="2026-11-20" rows={[]} matchDates={[]} />);
    const head = container.querySelector<HTMLElement>(".home-head")!;
    const h1 = within(head).getByRole("heading", { level: 1, name: "日程・結果" });
    const button = within(head).getByRole("button", { name: "カレンダー" });
    expect(h1.nextElementSibling).toContainElement(button);
    const nav = screen.getByRole("navigation", { name: "日付の切り替え" });
    expect(within(nav).queryByRole("button", { name: "カレンダー" })).toBeNull();
  });

  it("CSS：.home-head が位置の基準で横並び、パネルは左端を揃えて重ね、開いている間は z-index 50", () => {
    expect(rule(".home-head")).toMatch(/position:\s*relative;/);
    expect(rule(".home-head")).toMatch(/display:\s*flex;/);
    const panel = rule(".home-calendar-panel");
    expect(panel).toMatch(/position:\s*absolute;/);
    expect(panel).toMatch(/left:\s*0;/);
    expect(panel).not.toMatch(/translateX\(-50%\)/);
    expect(rule('.home-head:has(.home-calendar[data-open="true"])')).toMatch(/z-index:\s*50;/);
  });
});
