// @vitest-environment node
import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";
import { config, NOT_FOUND_PATH, proxy } from "@/proxy";
import { getSeason } from "@/lib/data";
import { isKnownPath } from "@/lib/sitePaths";

const j1Club = getSeason("j1").clubs[0].clubId;
const j1Ids = new Set(getSeason("j1").clubs.map((c) => c.clubId));
const j2OnlyClub = getSeason("j2").clubs.find((c) => !j1Ids.has(c.clubId))!.clubId;

describe("AC121 存在しない URL は HTTP 404", () => {
  it.each([
    "/",
    "/j1",
    "/j1/",
    `/j1/clubs/${j1Club}`,
    "/seasons/2025/j2/results",
    "/compare",
    "/privacy",
    "/settings",
    "/cups",
    "/cups/acle/seasons/2024-2025",
    "/seasons/2026-2027/j1",
    "/cups/emperors/seasons/2026",
  ])("isKnownPath(%s) は true", (path) => {
    expect(isKnownPath(path)).toBe(true);
  });

  it.each([
    "/xyz",
    "/j4",
    "/j1/clubs/no-such-club",
    `/j1/clubs/${j2OnlyClub}`,
    "/seasons/2020/j3",
    "/seasons/2019/j1",
    "/cups/foo",
    "/cups/emperors/seasons/2024",
    "/j1/results/extra",
  ])("isKnownPath(%s) は false", (path) => {
    expect(isKnownPath(path)).toBe(false);
  });

  it("知らない URL には、ステータス 404 のレスポンスを返す", () => {
    const response = proxy(new NextRequest("https://www.jtabletrace.com/xyz"));
    expect(response.status).toBe(404);
  });

  it("知っている URL は、そのまま通す（ステータスを変えず、書き換えもリダイレクトもしない）", () => {
    const response = proxy(new NextRequest("https://www.jtabletrace.com/j1?view=rank"));
    expect(response.status).toBe(200);
    expect(response.headers.get("x-middleware-next")).toBe("1");
    expect(response.headers.get("x-middleware-rewrite")).toBeNull();
    expect(response.headers.get("location")).toBeNull();
  });

  it("matcher は /_next/・/_vercel/ の下と、ちょうど /og・robots.txt・sitemap.xml・アイコンに当たらない", () => {
    const [matcher] = config.matcher;
    const re = new RegExp(`^${matcher}$`);
    for (const path of [
      "/_next/static/chunks/a.js",
      "/_vercel/insights/script.js",
      "/og",
      "/robots.txt",
      "/sitemap.xml",
      "/favicon.ico",
      "/icon.svg",
      "/apple-icon.png",
    ]) {
      expect(re.test(path), path).toBe(false);
    }
  });

  it("matcher は、ページの URL と、ドットを含む知らない 1 段の URL・/og の下には当たる", () => {
    const [matcher] = config.matcher;
    const re = new RegExp(`^${matcher}$`);
    for (const path of ["/", "/xyz", "/j1", "/j1/clubs/urawa", "/compare", "/wp-login.php", "/.env", "/og/results", "/ogx", "/robots.txt.bak"]) {
      expect(re.test(path), path).toBe(true);
    }
  });

  it("書き換え先の NOT_FOUND_PATH は、知らない URL で、どのページのパスの形にも当たらない", () => {
    expect(isKnownPath(NOT_FOUND_PATH)).toBe(false);
    const [first, second] = NOT_FOUND_PATH.split("/").slice(1);
    expect(["seasons", "cups", "og", "compare", "privacy", "settings"]).not.toContain(first);
    // [category] の子（clubs・results）に当たると、[category] のページとして描画されてしまう
    expect(["clubs", "results"]).not.toContain(second);
  });
});
