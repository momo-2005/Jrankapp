import { readFileSync } from "node:fs";
import path from "node:path";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { HomeCalendar } from "@/components/HomeCalendar";

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn() }), usePathname: () => "/" }));

const raw = readFileSync(path.join(process.cwd(), "app/globals.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");

/** メディアクエリの外（トップレベル）のルールだけを残す */
const topLevel = (src: string) => {
  let out = "";
  let depth = 0;
  let inMedia = false;
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (depth === 0 && src.startsWith("@media", i)) inMedia = true;
    if (c === "{") depth++;
    if (!inMedia) out += c;
    if (c === "}") {
      depth--;
      if (depth === 0) inMedia = false;
    }
  }
  return out;
};

/** `@media (max-width: 639px)` の中身をつなげたもの */
const mobile = [...raw.matchAll(/@media \(max-width: 639px\) \{/g)]
  .map((m) => {
    let depth = 1;
    let i = m.index! + m[0].length;
    const start = i;
    for (; i < raw.length && depth > 0; i++) {
      if (raw[i] === "{") depth++;
      if (raw[i] === "}") depth--;
    }
    return raw.slice(start, i - 1);
  })
  .join("\n");

const ruleIn = (src: string, selector: string) =>
  [...src.matchAll(/([^{}]+)\{([^}]*)\}/g)]
    .filter((m) => m[1].trim() === selector)
    .map((m) => m[2])
    .join("\n");
const rule = (selector: string) => ruleIn(topLevel(raw), selector);

// AC113：カレンダーは画面の中央に大きく
describe("AC113 カレンダーは画面の中央に大きく", () => {
  it("パネルは画面の真ん中に fixed で重ね、画面の外にはみ出さない", () => {
    const panel = rule(".home-calendar-panel");
    expect(panel).toMatch(/position:\s*fixed;/);
    expect(panel).toMatch(/top:\s*50%;/);
    expect(panel).toMatch(/left:\s*50%;/);
    expect(panel).toMatch(/transform:\s*translate\(-50%,\s*-50%\);/);
    expect(panel).toMatch(/width:\s*min\(480px,\s*calc\(100vw - 32px\)\);/);
    expect(panel).toMatch(/max-height:\s*calc\(100dvh - 32px\);/);
    expect(panel).toMatch(/overflow-y:\s*auto;/);
    expect(panel).not.toMatch(/position:\s*absolute;/);
    // 画面が低くてボタンと重なっても、パネルがボタンより上に来る
    const z = (s: string) => Number(s.match(/z-index:\s*(\d+);/)![1]);
    expect(z(panel)).toBeGreaterThan(z(rule(".home-calendar-toggle")));
  });

  it("中身も大きい：月の見出し 1.25rem・日付のマス 56px 以上で 1.125rem・列の見出し 0.875rem", () => {
    expect(rule(".home-calendar-head h3")).toMatch(/font-size:\s*1\.25rem;/);
    expect(rule(".home-calendar-day")).toMatch(/min-height:\s*56px;/);
    expect(rule(".home-calendar-day")).toMatch(/font-size:\s*1\.125rem;/);
    expect(rule(".home-calendar-weekday")).toMatch(/font-size:\s*0\.875rem;/);
  });

  it("画面幅 640px 未満では日付のマスは 44px 以上で 1rem", () => {
    expect(ruleIn(mobile, ".home-calendar-day")).toMatch(/min-height:\s*44px;/);
    expect(ruleIn(mobile, ".home-calendar-day")).toMatch(/font-size:\s*1rem;/);
  });

  it("ボタンを押すと dialog「カレンダー」と幕が出る", () => {
    render(<HomeCalendar selected="2026-11-20" today="2026-11-20" matchDates={["2026-11-21"]} />);
    fireEvent.click(screen.getByRole("button", { name: "カレンダー" }));
    expect(screen.getByRole("dialog", { name: "カレンダー" })).toHaveAttribute("aria-modal", "true");
    expect(document.querySelector(".home-calendar-backdrop")).not.toBeNull();
  });
});
