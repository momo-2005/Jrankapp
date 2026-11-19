import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { NARROW_QUERY } from "@/lib/media";

const css = readFileSync(path.join(process.cwd(), "app/globals.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");

/** `@media (max-width: 639px) { ... }` の中身を、書いてある順にすべて取り出す */
function blocks(head: string): { body: string; at: number }[] {
  const found: { body: string; at: number }[] = [];
  let from = css.indexOf(head);
  while (from !== -1) {
    let depth = 0;
    let i = from + head.length - 1;
    for (; i < css.length; i++) {
      if (css[i] === "{") depth++;
      else if (css[i] === "}" && --depth === 0) break;
    }
    found.push({ body: css.slice(from + head.length, i), at: from });
    from = css.indexOf(head, i);
  }
  return found;
}

/** ブロックの中の、そのセレクタだけのルールの中身 */
const ruleIn = (body: string, selector: string) =>
  [...body.matchAll(/([^{}]+)\{([^}]*)\}/g)].filter((m) => m[1].trim() === selector).map((m) => m[2]);

// AC86：狭い画面のヘッダーと区切り（spec 4 章「全画面共通：スマホでの使いやすさ」）
describe("AC86 狭い画面のヘッダーと区切り", () => {
  it("画面幅の区切りは max-width: 759px と 639px だけ（760px・640px は無い）", () => {
    const widths = [...css.matchAll(/max-width:\s*(\d+)px\)/g)].map((m) => m[1]);
    expect(new Set(widths)).toEqual(new Set(["759", "639"]));
    // JS 側の狭い画面の判定も同じ区切り
    expect(NARROW_QUERY).toBe("(max-width: 759px)");
  });

  it("639px 以下ではヘッダーの上下の余白が 10px、サイト名が 1.125rem", () => {
    const narrow = blocks("@media (max-width: 639px) {").map((b) => b.body).join("\n");
    const header = ruleIn(narrow, ".site-header").join("\n");
    expect(header).toMatch(/padding-top:\s*10px;/);
    expect(header).toMatch(/padding-bottom:\s*10px;/);
    expect(ruleIn(narrow, ".site-title").join("\n")).toMatch(/font-size:\s*1\.125rem;/);
  });

  it("上書きが元の指定より後ろにあって効く（ヘッダー・サイト名・メニューボタンの固定位置）", () => {
    const narrow = blocks("@media (max-width: 639px) {");
    const lastAt = (selector: string, prop: RegExp) =>
      Math.max(...narrow.filter((b) => ruleIn(b.body, selector).some((r) => prop.test(r))).map((b) => b.at));
    // 元の指定（@media の外）の位置
    const baseAt = (selector: string) => {
      const at = css.indexOf(`\n${selector} {`);
      expect(at, `${selector} の元の指定が見つからない`).toBeGreaterThan(-1);
      return at;
    };
    expect(lastAt(".site-header", /padding-top/)).toBeGreaterThan(baseAt(".site-header"));
    expect(lastAt(".site-title", /font-size/)).toBeGreaterThan(baseAt(".site-title"));
    // メニューを開くボタンは薄いヘッダー（45px）の下に残す
    expect(lastAt(".site-sidebar", /top:\s*55px/)).toBeGreaterThan(baseAt(".site-sidebar"));
  });
});
