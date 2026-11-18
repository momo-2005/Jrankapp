import { readFileSync } from "node:fs";
import { render, screen } from "@testing-library/react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import RootLayout from "@/app/layout";
import { SiteIcon } from "@/components/SiteIcon";

const iconSvg = () => new DOMParser().parseFromString(readFileSync("app/icon.svg", "utf8"), "image/svg+xml").documentElement;

/** 図形の形を比べられるように、要素名と形の属性だけを取り出す（React の属性名の違いは無視する） */
const shapes = (root: Element) =>
  [...root.querySelectorAll("rect, line, polyline, circle")].map((el) => {
    const pick = ["width", "height", "rx", "x1", "y1", "x2", "y2", "points", "cx", "cy", "r", "fill", "stroke"];
    return [el.tagName, ...pick.map((a) => el.getAttribute(a) ?? "")].join("|");
  });

// AC53：サイトアイコン
describe("AC53 サイトアイコン", () => {
  it("app/icon.svg は 512×512 の viewBox で、墨色の角丸の正方形・罫線 4 本・白い折れ線・緑の点", () => {
    const svg = iconSvg();
    expect(svg.getAttribute("viewBox")).toBe("0 0 512 512");
    const rect = svg.querySelector("rect")!;
    expect(rect.getAttribute("fill")).toBe("#181c1a");
    expect(Number(rect.getAttribute("rx"))).toBeGreaterThan(0);
    const rules = svg.querySelectorAll("g line");
    expect(rules).toHaveLength(4);
    expect(rules[0].parentElement!.getAttribute("stroke")).toBe("#3d4641");
    expect(svg.querySelector("polyline")!.getAttribute("stroke")).toBe("#fafaf8");
    expect(svg.querySelector("circle")!.getAttribute("fill")).toBe("#2fa36b");
  });

  it("app/favicon.ico は 16・32・48px の 3 枚を含む", () => {
    const ico = readFileSync("app/favicon.ico");
    expect(ico.readUInt16LE(2)).toBe(1); // 種類＝アイコン
    const count = ico.readUInt16LE(4);
    const sizes = Array.from({ length: count }, (_, i) => ico.readUInt8(6 + 16 * i) || 256);
    expect(sizes).toEqual([16, 32, 48]);
  });

  it("app/apple-icon.png は 180×180 の PNG", () => {
    const png = readFileSync("app/apple-icon.png");
    expect(png.subarray(1, 4).toString("ascii")).toBe("PNG");
    expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([180, 180]);
  });

  it("ヘッダーのアイコンは app/icon.svg と同じ形", () => {
    const { container } = render(<SiteIcon />);
    expect(shapes(container.querySelector("svg")!)).toEqual(shapes(iconSvg()));
  });

  it("ヘッダーのサイト名の左に 24px のアイコンが出て、リンクは「TableTrace」とだけ読まれる", () => {
    const html = renderToStaticMarkup(RootLayout({ children: <p>本文</p> } as Parameters<typeof RootLayout>[0]));
    document.body.innerHTML = html.slice(html.indexOf("<body>") + 6, html.indexOf("</body>"));
    const link = screen.getByRole("link", { name: "TableTrace" });
    const icon = link.firstElementChild!;
    expect(icon.tagName.toLowerCase()).toBe("svg");
    expect(icon).toHaveAttribute("aria-hidden", "true");
    expect([icon.getAttribute("width"), icon.getAttribute("height")]).toEqual(["24", "24"]);
  });
});
