import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

// <Analytics /> は画面に何も出さないので、目印の要素に差し替えて置き場所を確かめる
vi.mock("@vercel/analytics/next", () => ({ Analytics: () => <i data-testid="vercel-analytics" /> }));

const { default: RootLayout } = await import("@/app/layout");

/** dir の下の .ts・.tsx をすべて集める */
function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = path.join(dir, name);
    if (statSync(full).isDirectory()) return sourceFiles(full);
    return /\.(ts|tsx)$/.test(name) ? [full] : [];
  });
}

describe("AC124 アクセス解析", () => {
  it("package.json の dependencies に @vercel/analytics がある", () => {
    const pkg = JSON.parse(readFileSync(path.join(process.cwd(), "package.json"), "utf8"));
    expect(pkg.dependencies["@vercel/analytics"]).toBeTruthy();
  });

  it("ルートの layout の <body> の中に <Analytics /> が 1 つある", () => {
    const html = renderToStaticMarkup(RootLayout({ children: <p>本文</p> } as Parameters<typeof RootLayout>[0]));
    const body = html.slice(html.indexOf("<body"), html.indexOf("</body>"));
    expect(body.match(/data-testid="vercel-analytics"/g)).toHaveLength(1);
    expect(html.match(/data-testid="vercel-analytics"/g)).toHaveLength(1);
  });

  it("layout は @vercel/analytics/next から Analytics を読み込む", () => {
    const source = readFileSync(path.join(process.cwd(), "app/layout.tsx"), "utf8");
    expect(source).toMatch(/import\s*\{\s*Analytics\s*\}\s*from\s*["']@vercel\/analytics\/next["']/);
  });

  it("app・components・lib で document.cookie を使うのは、最初に開くリーグの設定（AC146）の部品だけ", () => {
    const files = ["app", "components", "lib"].flatMap((dir) => sourceFiles(path.join(process.cwd(), dir)));
    const offenders = files.filter((file) => readFileSync(file, "utf8").includes("document.cookie"));
    expect(offenders.map((file) => path.relative(process.cwd(), file))).toEqual([path.join("components", "HomeLeagueSettings.tsx")]);
  });
});
