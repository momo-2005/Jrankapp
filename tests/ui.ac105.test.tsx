import { readFileSync } from "node:fs";
import path from "node:path";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import Loading from "@/app/loading";

const css = () => readFileSync(path.join(process.cwd(), "app/globals.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");

/** 指定した @media の中身（入れ子の波かっこを数えて取り出す） */
function mediaCss(query: string): string {
  const text = css();
  const blocks: string[] = [];
  const head = new RegExp(`@media ${query.replace(/[()]/g, "\\$&")}\\s*\\{`, "g");
  for (const m of text.matchAll(head)) {
    let depth = 1;
    let i = m.index! + m[0].length;
    const start = i;
    for (; i < text.length && depth > 0; i++) depth += text[i] === "{" ? 1 : text[i] === "}" ? -1 : 0;
    blocks.push(text.slice(start, i - 1));
  }
  return blocks.join("\n");
}
/** セレクタの並び（カンマ区切り）に selector を含むルールの中身 */
const ruleIn = (text: string, selector: string) =>
  [...text.matchAll(/([^{}]+)\{([^}]*)\}/g)]
    .filter((m) => m[1].split(",").map((s) => s.trim()).includes(selector))
    .map((m) => m[2])
    .join("\n");

const iconSvg = () => new DOMParser().parseFromString(readFileSync("app/icon.svg", "utf8"), "image/svg+xml").documentElement;
const attrs = (el: Element, names: string[]) => names.map((n) => el.getAttribute(n) ?? "").join("|");

// AC105：読み込み中の表示
describe("AC105 読み込み中の表示", () => {
  it("role=status があり、読み上げは「読み込み中…」だけ。絵は aria-hidden の 96px", () => {
    render(<Loading />);
    const status = screen.getByRole("status");
    expect(status.textContent).toBe("読み込み中…");
    const svg = status.querySelector("svg")!;
    expect(svg).toHaveAttribute("aria-hidden", "true");
    expect([svg.getAttribute("width"), svg.getAttribute("height"), svg.getAttribute("viewBox")]).toEqual(["96", "96", "0 0 512 512"]);
  });

  it("正方形・罫線 4 本・折れ線・点は app/icon.svg と同じ形と色で、ほかに波紋の輪が 1 つ", () => {
    const { container } = render(<Loading />);
    const svg = container.querySelector("svg")!;
    const icon = iconSvg();

    expect(attrs(svg.querySelector("rect")!, ["width", "height", "rx", "fill"])).toBe(attrs(icon.querySelector("rect")!, ["width", "height", "rx", "fill"]));

    const lines = [...svg.querySelectorAll("line")];
    const iconLines = [...icon.querySelectorAll("line")];
    expect(lines).toHaveLength(4);
    expect(lines.map((l) => attrs(l, ["x1", "y1", "x2", "y2"]))).toEqual(iconLines.map((l) => attrs(l, ["x1", "y1", "x2", "y2"])));
    expect(lines[0].parentElement!.getAttribute("stroke")).toBe(iconLines[0].parentElement!.getAttribute("stroke"));
    lines.forEach((l) => expect(l).toHaveAttribute("pathLength", "1"));

    const trace = svg.querySelector("polyline")!;
    expect(attrs(trace, ["points", "stroke"])).toBe(attrs(icon.querySelector("polyline")!, ["points", "stroke"]));
    expect(trace).toHaveAttribute("pathLength", "1");

    const iconDot = icon.querySelector("circle")!;
    const circles = [...svg.querySelectorAll("circle")];
    expect(circles).toHaveLength(2);
    const dot = circles.find((c) => c.getAttribute("fill") !== "none")!;
    const ring = circles.find((c) => c.getAttribute("fill") === "none")!;
    expect(attrs(dot, ["cx", "cy", "r", "fill"])).toBe(attrs(iconDot, ["cx", "cy", "r", "fill"]));
    expect(attrs(ring, ["cx", "cy", "r"])).toBe(attrs(iconDot, ["cx", "cy", "r"]));
  });

  it("画面全体に固定して重ね、絵の中心を画面の中心に置く。文字は絵の下にはみ出し、クリックは受けない", () => {
    const text = css();
    const page = ruleIn(text, ".loading-page");
    for (const decl of [/position:\s*fixed/, /inset:\s*0/, /display:\s*grid/, /place-items:\s*center/, /pointer-events:\s*none/]) {
      expect(page).toMatch(decl);
    }
    expect(ruleIn(text, ".loading-center")).toMatch(/position:\s*relative/);
    expect(ruleIn(text, ".loading-mark")).toMatch(/display:\s*block/);
    const label = ruleIn(text, ".loading-label");
    expect(label).toMatch(/position:\s*absolute/);
    expect(label).toMatch(/top:\s*100%/);

    // 文字は絵を包む .loading-center の中にあり、.loading-page の直下には .loading-center だけ
    const { container } = render(<Loading />);
    const root = container.querySelector(".loading-page")!;
    expect([...root.children].map((c) => c.className)).toEqual(["loading-center"]);
    expect(root.querySelector(".loading-center > .loading-label")).not.toBeNull();
  });

  it("globals.css に 4 つの @keyframes があり、1.2 秒でくり返す。罫線の 2〜4 本目は 0.04 秒ずつ遅れる", () => {
    const text = css();
    const names = ["loading-rule", "loading-trace", "loading-dot", "loading-ring"];
    for (const name of names) {
      expect(text).toMatch(new RegExp(`@keyframes ${name}\\s*\\{`));
      expect(ruleIn(text, `.loading-mark .${name}`)).toMatch(new RegExp(`animation:\\s*${name}\\s+1\\.2s[^;]*infinite`));
    }
    expect(ruleIn(text, ".loading-mark .loading-rule:nth-child(2)")).toMatch(/animation-delay:\s*0\.04s/);
    expect(ruleIn(text, ".loading-mark .loading-rule:nth-child(3)")).toMatch(/animation-delay:\s*0\.08s/);
    expect(ruleIn(text, ".loading-mark .loading-rule:nth-child(4)")).toMatch(/animation-delay:\s*0\.12s/);
  });

  it("prefers-reduced-motion: reduce では動きを止め、線は引き終えた形、波紋は出さない", () => {
    const reduce = mediaCss("(prefers-reduced-motion: reduce)");
    for (const name of ["loading-rule", "loading-trace", "loading-dot", "loading-ring"]) {
      expect(ruleIn(reduce, `.loading-mark .${name}`)).toMatch(/animation:\s*none/);
    }
    expect(ruleIn(reduce, ".loading-mark .loading-rule")).toMatch(/stroke-dashoffset:\s*0/);
    expect(ruleIn(reduce, ".loading-mark .loading-trace")).toMatch(/stroke-dashoffset:\s*0/);
    expect(ruleIn(reduce, ".loading-mark .loading-ring")).toMatch(/display:\s*none/);
  });
});
