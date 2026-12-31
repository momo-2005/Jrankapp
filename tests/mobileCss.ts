// スマホの画面（spec「全画面共通：スマホの画面」）のテストで使う、globals.css の読み取り

/** `@media (max-width: 759px) { ... }` の中身をすべて取り出す（入れ子の波かっこを数えて閉じを探す） */
export function narrowBlocks(css: string): string[] {
  const head = "@media (max-width: 759px) {";
  const blocks: string[] = [];
  let from = css.indexOf(head);
  while (from !== -1) {
    let depth = 0;
    let i = from + head.length - 1;
    for (; i < css.length; i++) {
      if (css[i] === "{") depth++;
      else if (css[i] === "}" && --depth === 0) break;
    }
    blocks.push(css.slice(from + head.length, i));
    from = css.indexOf(head, i);
  }
  return blocks;
}

/** 760px 未満のブロックの中のルールを、セレクタ（カンマで分けた 1 つずつ）→ 中身（同じセレクタが何度あればつないだもの）にする */
export function narrowRules(css: string): Map<string, string> {
  const rules = new Map<string, string>();
  for (const block of narrowBlocks(css)) {
    const plain = block.replace(/\/\*[\s\S]*?\*\//g, "");
    for (const m of plain.matchAll(/([^{}]+)\{([^}]*)\}/g)) {
      for (const selector of m[1].split(",").map((s) => s.trim())) {
        rules.set(selector, `${rules.get(selector) ?? ""}${m[2]}`);
      }
    }
  }
  return rules;
}
