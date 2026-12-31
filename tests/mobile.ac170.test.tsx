import { readFileSync } from "node:fs";
import path from "node:path";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ScrollHint } from "@/components/ScrollHint";
import { narrowRules } from "./mobileCss";
import { FIXTURES } from "./uiFixture";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn() }), usePathname: () => "/j1/results" }));

const css = readFileSync(path.join(process.cwd(), "app/globals.css"), "utf8");

/** jsdom はレイアウトを計算しないので、表の欄の幅とスクロール位置を決めてスクロールのイベントを起こす */
function layout(el: HTMLElement, { scrollWidth, clientWidth, scrollLeft }: { scrollWidth: number; clientWidth: number; scrollLeft: number }) {
  Object.defineProperty(el, "scrollWidth", { configurable: true, value: scrollWidth });
  Object.defineProperty(el, "clientWidth", { configurable: true, value: clientWidth });
  Object.defineProperty(el, "scrollLeft", { configurable: true, writable: true, value: scrollLeft });
  act(() => {
    fireEvent.scroll(el);
  });
}

function show() {
  const { container } = render(
    <ScrollHint>
      <table>
        <tbody>
          <tr>
            <td>表</td>
          </tr>
        </tbody>
      </table>
    </ScrollHint>,
  );
  return { fade: container.querySelector<HTMLElement>(".scroll-fade")!, box: container.querySelector<HTMLElement>(".scroll-fade > .table-scroll")! };
}

const hint = () => screen.queryByText("横にスクロールできます →");

// AC170：対戦表の続きの印（spec「全画面共通：スマホの画面」のフェーズ 3）
describe("AC170 対戦表の続きの印", () => {
  it("右に続きがある間は、文「横にスクロールできます →」と右端の影（data-more=true）を出す", () => {
    const { fade, box } = show();
    layout(box, { scrollWidth: 900, clientWidth: 358, scrollLeft: 0 });
    expect(hint()).not.toBeNull();
    expect(fade).toHaveAttribute("data-more", "true");
  });

  it("右端までスクロールすると影を消す（文は残す）", () => {
    const { fade, box } = show();
    layout(box, { scrollWidth: 900, clientWidth: 358, scrollLeft: 0 });
    layout(box, { scrollWidth: 900, clientWidth: 358, scrollLeft: 542 });
    expect(fade).toHaveAttribute("data-more", "false");
    expect(hint()).not.toBeNull();
  });

  it("表が画面に収まるときは、文も影も出さない", () => {
    const { fade, box } = show();
    layout(box, { scrollWidth: 358, clientWidth: 358, scrollLeft: 0 });
    expect(hint()).toBeNull();
    expect(fade).toHaveAttribute("data-more", "false");
  });

  it("画面 5 の表は ScrollHint の中にあり、行見出しの列の固定（.results-row-head）はそのまま", async () => {
    const { ResultsPageBody } = await import("@/components/ResultsPageBody");
    const { container } = render(<ResultsPageBody data={FIXTURES.j1} />);
    const box = container.querySelector(".results-grid .scroll-fade > .table-scroll")!;
    expect(box.querySelector("table")).not.toBeNull();
    expect(box.querySelectorAll("th.results-row-head").length).toBe(FIXTURES.j1.clubs.length);
  });

  it("globals.css：文と影は max-width: 759px の中だけで出し、760px 以上は文を隠す", () => {
    const rules = narrowRules(css);
    expect(rules.get(".scroll-hint")).toMatch(/display:\s*block/);
    const fadeRule = rules.get('.scroll-fade[data-more="true"]::after')!;
    expect(fadeRule).toMatch(/linear-gradient\(to right, transparent, var\(--bg\)\)/);
    expect(fadeRule).toMatch(/width:\s*24px/);
    const outside = css.replace(/\/\*[\s\S]*?\*\//g, "").replace(/@media \(max-width: 759px\) \{[\s\S]*?\n\}/g, "");
    expect(outside).toMatch(/\n\.scroll-hint \{\s*display: none;\s*\}/);
    expect(outside).not.toMatch(/data-more/);
  });
});
