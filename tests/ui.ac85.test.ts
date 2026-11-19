import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const css = readFileSync(path.join(process.cwd(), "app/globals.css"), "utf8");

/** すべてのスタイルのルールを、外側の @規則（入れ子の順）と一緒に取り出す */
function rules(): { selector: string; atRules: string[] }[] {
  const found: { selector: string; atRules: string[] }[] = [];
  const stack: (string | null)[] = [];
  let text = "";
  const src = css.replace(/\/\*[\s\S]*?\*\//g, "");
  for (const c of src) {
    if (c === "{") {
      const head = text.trim();
      if (head.startsWith("@")) stack.push(head);
      else {
        found.push({ selector: head, atRules: stack.filter((s): s is string => s !== null) });
        stack.push(null);
      }
      text = "";
    } else if (c === "}") {
      stack.pop();
      text = "";
    } else if (c === ";") {
      text = "";
    } else text += c;
  }
  return found;
}

// AC85：ホバー色はホバーできる端末だけ（spec 4 章「全画面共通：スマホでの使いやすさ」）
describe("AC85 ホバー色はホバーできる端末だけ", () => {
  it(":hover を含むセレクタはすべて @media (hover: hover) の中にある", () => {
    const hoverRules = rules().filter((r) => r.selector.includes(":hover"));
    expect(hoverRules.length).toBeGreaterThan(0);
    const outside = hoverRules.filter((r) => !r.atRules.includes("@media (hover: hover)")).map((r) => r.selector);
    expect(outside).toEqual([]);
  });

  it("@media (hover: hover) の中のルールは、:hover を含むセレクタだけ（フォーカスなどを巻き込まない）", () => {
    const inside = rules().filter((r) => r.atRules.includes("@media (hover: hover)"));
    const notHover = inside.flatMap((r) => r.selector.split(",").map((s) => s.trim())).filter((s) => !s.includes(":hover"));
    expect(notHover).toEqual([]);
  });

  it(":focus-visible の指定は @media (hover: hover) の外にも残っている（サイドバーの項目・詳細リンクを含む）", () => {
    const focusOutside = rules()
      .filter((r) => !r.atRules.includes("@media (hover: hover)"))
      .flatMap((r) => r.selector.split(",").map((s) => s.trim()))
      .filter((s) => s.includes(":focus-visible"));
    expect(focusOutside).toEqual(expect.arrayContaining([":focus-visible", ".nav-item:focus-visible", ".club-detail-link:focus-visible"]));
  });

  it("検索候補の選んでいる行（aria-selected）の背景は、ホバーと切り離してどの端末でも出る", () => {
    const outside = rules().filter((r) => !r.atRules.includes("@media (hover: hover)"));
    expect(outside.some((r) => r.selector.split(",").map((s) => s.trim()).includes('.club-search-option[aria-selected="true"]'))).toBe(true);
  });
});
