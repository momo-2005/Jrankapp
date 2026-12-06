// @vitest-environment node
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";
import { proxy } from "@/proxy";
import { isKnownPath, listSitePaths } from "@/lib/sitePaths";

/** Proxy に通して [ステータス, Location のパスとクエリ] */
function visit(url: string, cookie?: string): [number, string | null] {
  const request = new NextRequest(`https://www.jtabletrace.com${url}`, cookie === undefined ? undefined : { headers: { cookie } });
  const response = proxy(request);
  const location = response.headers.get("location");
  return [response.status, location === null ? null : location.replace("https://www.jtabletrace.com", "")];
}

// AC144：トップページの行き先
describe("AC144 トップページの行き先", () => {
  it("Cookie が無ければ /j1 へ 307", () => {
    expect(visit("/")).toEqual([307, "/j1"]);
  });

  it("307 は共有のキャッシュに残させない（Cache-Control: private, no-store）", () => {
    const response = proxy(new NextRequest("https://www.jtabletrace.com/", { headers: { cookie: "jrank_home_league=j2" } }));
    expect(response.headers.get("cache-control")).toBe("private, no-store");
  });

  it.each([
    ["jrank_home_league=j2", "/j2"],
    ["jrank_home_league=j3", "/j3"],
    ["jrank_home_league=j4", "/j1"],
    ["jrank_home_league=J2", "/j1"],
    ["jrank_home_league=", "/j1"],
    ["other=1; jrank_home_league=j3", "/j3"],
  ])("Cookie %s なら %s へ 307", (cookie, to) => {
    expect(visit("/", cookie)).toEqual([307, to]);
  });

  it("/?date=2026-11-19 は Cookie によらず /schedule?date=2026-11-19 へ 308", () => {
    expect(visit("/?date=2026-11-19")).toEqual([308, "/schedule?date=2026-11-19"]);
    expect(visit("/?date=2026-11-19", "jrank_home_league=j3")).toEqual([308, "/schedule?date=2026-11-19"]);
  });

  it("/ は知っている URL だが、サイトマップには入らない。app/page.tsx は無く、ヘッダーのサイト名は / へのふつうのリンク（毎回サーバーで行き先を決める）", () => {
    expect(isKnownPath("/")).toBe(true);
    expect(listSitePaths()).not.toContain("/");
    expect(existsSync(path.join(process.cwd(), "app/page.tsx"))).toBe(false);
    expect(readFileSync(path.join(process.cwd(), "components/SiteHeader.tsx"), "utf8")).toContain('<a href="/" className="site-title">');
  });
});
