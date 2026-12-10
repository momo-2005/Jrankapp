import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import RootLayout, { metadata } from "@/app/layout";
import { generateMetadata as categoryMetadata } from "@/app/[category]/page";
import { generateMetadata as compareMetadata } from "@/app/compare/page";
import { compareCsv, standingsCsv } from "@/lib/csv";
import { FAVORITES_KEY } from "@/lib/favorites";
import { OG_FOOTER } from "@/lib/og";
import { computeProgress } from "@/lib/standings";
import { seasonFor } from "./uiFixture";

const header = () => {
  const html = renderToStaticMarkup(RootLayout({ children: <p>本文</p> } as Parameters<typeof RootLayout>[0]));
  document.body.innerHTML = html.slice(html.indexOf("<body>") + 6, html.indexOf("</body>"));
  return document.body.querySelector(".site-header")!;
};

// AC52：サイト名 TableTrace
describe("AC52 サイト名 TableTrace", () => {
  it("ヘッダーのリンクの文字が TableTrace で、リンク先は /（ホームページ）", () => {
    const link = header().querySelector("a.site-title")!;
    expect(link.textContent?.trim()).toBe("TableTrace");
    expect(link.getAttribute("href")).toBe("/");
  });

  it("トップの title は「TableTrace｜Jリーグ 勝ち点推移グラフ・順位推移」", () => {
    expect(metadata.title).toBe("TableTrace｜Jリーグ 勝ち点推移グラフ・順位推移");
  });

  it("各ページの title は ｜TableTrace で終わる（/j2・/compare）", async () => {
    const j2 = await categoryMetadata({
      params: Promise.resolve({ category: "j2" }),
      searchParams: Promise.resolve({}),
    } as Parameters<typeof categoryMetadata>[0]);
    expect(j2.title).toBe("J2 勝ち点推移グラフ・順位推移 2026–27｜Jリーグ｜TableTrace");
    const compare = await compareMetadata({ searchParams: Promise.resolve({}) } as Parameters<typeof compareMetadata>[0]);
    expect(compare.title).toBe("比較｜TableTrace");
  });

  it("OG 画像の右下は「TableTrace｜データ提供：TheSportsDB」", () => {
    expect(OG_FOOTER).toBe("TableTrace｜データ提供：TheSportsDB");
  });

  it("CSV のファイル名は tabletrace_ で始まる", () => {
    const data = seasonFor("j2");
    expect(standingsCsv(data, computeProgress(data, "home"), 1, "home").filename).toBe(
      `tabletrace_${data.season}_j2_home_r1.csv`,
    );
    expect(compareCsv([]).filename).toBe("tabletrace_compare.csv");
  });

  it("画面・タイトル・ファイル名を作るコードに Jrank は残っていない（保存キーの jrank: と Cookie 名 jrank_home_league を除く）", () => {
    const hits = ["app", "components", "lib"]
      .flatMap((dir) => readdirSync(dir, { recursive: true, encoding: "utf8" }).map((f) => path.join(dir, f)))
      .filter((f) => /\.tsx?$/.test(f))
      .flatMap((f) =>
        readFileSync(f, "utf8")
          .split("\n")
          .map((line, i) => ({ where: `${f}:${i + 1}`, line: line.replace(/jrank:|jrank_home_league/g, "") }))
          .filter(({ line }) => /jrank/i.test(line))
          .map(({ where }) => where),
      );
    expect(hits).toEqual([]);
  });

  it("お気に入りは今までどおり jrank:favorites に保存される", () => {
    expect(FAVORITES_KEY).toBe("jrank:favorites");
  });
});
