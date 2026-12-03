// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";
import robots from "@/app/robots";

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("AC118 robots.txt", () => {
  it("すべてのクローラーにサイト全体を許可し、サイトマップの場所を書く", () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://www.jtabletrace.com");
    const result = robots();
    expect(result.rules).toEqual({ userAgent: "*", allow: "/" });
    expect(result.sitemap).toBe("https://www.jtabletrace.com/sitemap.xml");
  });

  it("disallow は無い", () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://www.jtabletrace.com");
    const rules = [robots().rules].flat();
    for (const rule of rules) expect(rule).not.toHaveProperty("disallow");
  });
});
