import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import RootLayout from "@/app/layout";
import { REPORT_FORM_URL } from "@/lib/site";

const footer = () => {
  const html = renderToStaticMarkup(RootLayout({ children: <p>本文</p> } as Parameters<typeof RootLayout>[0]));
  document.body.innerHTML = html.slice(html.indexOf("<body>") + 6, html.indexOf("</body>"));
  return document.body.querySelector("footer.site-footer")!;
};

describe("AC122 フッター", () => {
  it("上から 非公式の表記・データ提供・誤りの報告とプライバシーポリシー の 3 つの段落", () => {
    const paragraphs = [...footer().querySelectorAll(":scope > p")].map((p) => p.textContent);
    expect(paragraphs).toEqual([
      "TableTrace は、Jリーグ・各クラブとは関係のない非公式のファンサイトです。",
      "データ提供：TheSportsDB",
      "誤りの報告・お問い合わせ｜プライバシーポリシー",
    ]);
  });

  it("「TheSportsDB」は https://www.thesportsdb.com へのリンク", () => {
    const link = [...footer().querySelectorAll("a")].find((a) => a.textContent === "TheSportsDB")!;
    expect(link.getAttribute("href")).toBe("https://www.thesportsdb.com");
  });

  it("「誤りの報告・お問い合わせ」は REPORT_FORM_URL を新しいタブで開く", () => {
    expect(REPORT_FORM_URL.startsWith("https://docs.google.com/forms/")).toBe(true);
    expect(REPORT_FORM_URL).not.toContain("?");
    const link = [...footer().querySelectorAll("a")].find((a) => a.textContent === "誤りの報告・お問い合わせ")!;
    expect(link.getAttribute("href")).toBe(REPORT_FORM_URL);
    expect(link.getAttribute("target")).toBe("_blank");
    expect(link.getAttribute("rel")).toBe("noopener noreferrer");
  });

  it("「プライバシーポリシー」は /privacy へ同じタブで移る", () => {
    const link = [...footer().querySelectorAll("a")].find((a) => a.textContent === "プライバシーポリシー")!;
    expect(link.getAttribute("href")).toBe("/privacy");
    expect(link.hasAttribute("target")).toBe(false);
  });
});
