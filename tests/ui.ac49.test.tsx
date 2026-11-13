import { readFileSync } from "node:fs";
import path from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import RootLayout from "@/app/layout";

/** AC49：ヘッダーの比較への入口（spec 4 章 全画面共通） */
describe("AC49 ヘッダーの比較への入口", () => {
  // <html> を含むレイアウトは render() では描けないので、文字列にしてから DOM に読む
  const header = () => {
    const html = renderToStaticMarkup(RootLayout({ children: <p>本文</p> } as Parameters<typeof RootLayout>[0]));
    // jest-dom は今の document の要素しか受け付けないので、body に入れて読む
    const body = html.slice(html.indexOf("<body>") + 6, html.indexOf("</body>"));
    document.body.innerHTML = body;
    return document.body.querySelector(".site-header")!;
  };

  it("ヘッダーに「データを比較」のリンクがあり、/compare を指してボタン風のクラスが付く", () => {
    const links = [...header().querySelectorAll("a")].filter((a) => a.textContent?.trim() === "データを比較");
    expect(links).toHaveLength(1);
    expect(links[0]).toHaveAttribute("href", "/compare");
    expect(links[0]).toHaveClass("site-nav-cta");
  });

  it("「比較」だけの古い文言のリンクは残っていない", () => {
    const texts = [...header().querySelectorAll("a")].map((a) => a.textContent?.trim());
    expect(texts).not.toContain("比較");
  });

  it("ボタン風の見た目：--accent の文字色と枠線、角丸 999px、ホバーで --accent-soft の背景", () => {
    const css = readFileSync(path.join(process.cwd(), "app/globals.css"), "utf8");
    const base = css.match(/\.site-nav \.site-nav-cta\s*\{([^}]*)\}/)?.[1] ?? "";
    expect(base).toMatch(/border:\s*1px solid var\(--accent\)/);
    expect(base).toMatch(/border-radius:\s*999px/);
    expect(base).toMatch(/color:\s*var\(--accent\)/);
    const hover = css.match(/\.site-nav \.site-nav-cta:hover\s*\{([^}]*)\}/)?.[1] ?? "";
    expect(hover).toMatch(/background:\s*var\(--accent-soft\)/);
  });
});
