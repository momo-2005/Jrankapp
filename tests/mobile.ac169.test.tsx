import { readFileSync } from "node:fs";
import path from "node:path";
import { render } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { CategoryView } from "@/components/CategoryView";
import { MatchSide } from "@/components/MatchSide";
import { getSeason } from "@/lib/data";
import { narrowRules } from "./mobileCss";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn() }), usePathname: () => "/j1" }));

const css = readFileSync(path.join(process.cwd(), "app/globals.css"), "utf8");
const data = getSeason("j1");
const club = (id: string) => data.clubs.find((c) => c.clubId === id)!;

beforeEach(() => window.history.replaceState(null, "", "/j1"));

// AC169：クラブ名を略称にする（spec「全画面共通：スマホの画面」のフェーズ 3）
describe("AC169 クラブ名を略称にする", () => {
  it("順位表のクラブ名のリンクは、文字がクラブ名（.club-name-long）で data-short が略称", () => {
    const { container } = render(<CategoryView data={data} section="standings" />);
    const links = [...container.querySelectorAll<HTMLAnchorElement>(".standings td.club-name a")];
    expect(links).toHaveLength(data.clubs.length);
    for (const a of links) {
      const id = a.getAttribute("href")!.split("/").at(-1)!;
      expect(a.textContent).toBe(club(id).name);
      expect(a.querySelector(".club-name-long")?.textContent).toBe(club(id).name);
      expect(a.getAttribute("data-short")).toBe(club(id).shortName);
    }
  });

  it("節ごとの試合の行のクラブ名のリンクも、文字がクラブ名で data-short が略称", () => {
    const { container } = render(<CategoryView data={data} section="results" />);
    const links = [...container.querySelectorAll<HTMLAnchorElement>(".round-results .match-side a")];
    expect(links.length).toBeGreaterThan(0);
    for (const a of links) {
      const id = a.getAttribute("href")!.split("/").at(-1)!;
      expect(a.textContent).toBe(club(id).name);
      expect(a.getAttribute("data-short")).toBe(club(id).shortName);
    }
  });

  it("shortName を渡さない MatchSide（日程・結果・カップ戦の行）は今までどおり data-short が無い", () => {
    const { container } = render(<MatchSide clubId="kashima" club={club("kashima")} side="home" basePath="/j1" />);
    const a = container.querySelector("a")!;
    expect(a.textContent).toBe(club("kashima").name);
    expect(a.hasAttribute("data-short")).toBe(false);
    expect(a.querySelector(".club-name-long")).toBeNull();
  });

  it("globals.css：max-width: 759px の中で、順位表と節ごとの試合のクラブ名を隠して ::after で略称を出し、折り返さない", () => {
    const rules = narrowRules(css);
    for (const scope of [".standings .club-name", ".round-results .match-side"]) {
      expect(rules.get(`${scope} a[data-short] .club-name-long`)).toMatch(/display:\s*none/);
      expect(rules.get(`${scope} a[data-short]::after`)).toMatch(/content:\s*attr\(data-short\)/);
      expect(rules.get(`${scope} a[data-short]`)).toMatch(/white-space:\s*nowrap/);
    }
    const outside = css.replace(/\/\*[\s\S]*?\*\//g, "").replace(/@media \(max-width: 759px\) \{[\s\S]*?\n\}/g, "");
    expect(outside).not.toMatch(/club-name-long/);
  });
});
