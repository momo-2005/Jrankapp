import { readFileSync } from "node:fs";
import path from "node:path";
import { render } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { StandingsTable } from "@/components/StandingsTable";
import { computeProgress, type StandingsTableKind } from "@/lib/standings";
import type { Category, Match, SeasonData } from "@/lib/types";
import { match, season } from "./helpers";

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn() }) }));

const ids = (n: number) => Array.from({ length: n }, (_, i) => `c${String(i + 1).padStart(2, "0")}`);

/** n クラブ。第 1 節は c01 vs c02 … の組で上のクラブが勝ち、第 2 節は下のクラブが勝つ */
function data(seasonId: string, category: Category, n: number): SeasonData {
  const clubIds = ids(n);
  const matches: Match[] = [];
  for (let i = 0; i < n; i += 2) {
    matches.push(match(1, clubIds[i], clubIds[i + 1], [i % 4 === 0 ? 3 : 1, 0]));
    matches.push(match(2, clubIds[i + 1], clubIds[i], [i % 4 === 0 ? 1 : 4, 0]));
  }
  return { ...season(clubIds, matches, category), season: seasonId };
}

function renderTable(d: SeasonData, table: StandingsTableKind = "all") {
  return render(
    <StandingsTable
      basePath="/j1"
      data={d}
      clubs={d.clubs}
      progress={computeProgress(d, table)}
      round={2}
      onRoundChange={() => {}}
      table={table}
      onTableChange={() => {}}
    />,
  );
}

const bodyRows = (container: HTMLElement) => [...container.querySelectorAll<HTMLTableRowElement>("tbody tr")];
const rankOf = (tr: HTMLTableRowElement) => Number(tr.querySelector("td")?.textContent);

/** 線が引かれている行の [順位, 種類]（zone-line-{種類} の class も確かめる） */
function lines(container: HTMLElement) {
  return bodyRows(container)
    .filter((tr) => tr.classList.contains("zone-line"))
    .map((tr) => {
      const kind = tr.dataset.zoneBoundary;
      expect(tr.classList.contains(`zone-line-${kind}`)).toBe(true);
      return [rankOf(tr), kind];
    });
}

/** 各順位の行の圏の背景（無ければ "-"。zone-row-{種類} の class も確かめる） */
function backgrounds(container: HTMLElement) {
  return bodyRows(container).map((tr) => {
    const kind = tr.dataset.zone;
    if (kind) expect(tr.classList.contains(`zone-row-${kind}`)).toBe(true);
    return kind ?? "-";
  });
}

const legend = (container: HTMLElement) => container.querySelector(".zone-legend")?.textContent ?? null;
const ACL_KINDS = ["acl", "aclPlayoff", "acle", "aclePlayoff", "acl2"];
const css = () => readFileSync(path.join(__dirname, "../app/globals.css"), "utf8");

// AC93：J1 の順位表の ACL 圏
describe("AC93 J1 の順位表の ACL 圏", () => {
  it("2023 の J1（18 クラブ）：2 位の下に ACLE本大会圏・3 位の下に ACL2圏の線、1〜2 位は ACLE本大会圏・3 位は ACL2圏の背景", () => {
    const { container } = renderTable(data("2023", "j1", 18));
    expect(lines(container)).toEqual([
      [2, "acle"],
      [3, "acl2"],
      [17, "relegation"],
    ]);
    expect(backgrounds(container)).toEqual(["acle", "acle", "acl2", ...Array(14).fill("-"), "relegation"]);
    expect(legend(container)).toBe("ACLE本大会圏：1〜2位 ／ ACL2圏：3位 ／ 降格圏：18位");
  });

  it("2021 の J1（20 クラブ）：2 位の下に ACL本大会圏・3 位の下に ACLプレーオフ圏の線と背景、凡例の先頭も同じ順", () => {
    const { container } = renderTable(data("2021", "j1", 20));
    expect(lines(container).slice(0, 2)).toEqual([
      [2, "acl"],
      [3, "aclPlayoff"],
    ]);
    expect(backgrounds(container).slice(0, 4)).toEqual(["acl", "acl", "aclPlayoff", "-"]);
    expect(legend(container)?.startsWith("ACL本大会圏：1〜2位 ／ ACLプレーオフ圏：3位 ／ ")).toBe(true);
  });

  it("2025 の J1（20 クラブ）：凡例は ACLE本大会圏 1〜2 位・ACLEプレーオフ圏 3 位・降格圏", () => {
    const { container } = renderTable(data("2025", "j1", 20));
    expect(lines(container)).toEqual([
      [2, "acle"],
      [3, "aclePlayoff"],
      [17, "relegation"],
    ]);
    expect(legend(container)).toBe("ACLE本大会圏：1〜2位 ／ ACLEプレーオフ圏：3位 ／ 降格圏：18〜20位");
  });

  it("現行シーズン（2026–27）の J1：3 位の下に ACLE本大会圏・5 位の下に ACLEプレーオフ圏の線、1〜3 位と 4〜5 位で背景が分かれる", () => {
    const { container } = renderTable(data("2026-2027", "j1", 20));
    expect(lines(container)).toEqual([
      [3, "acle"],
      [5, "aclePlayoff"],
      [17, "relegation"],
    ]);
    expect(backgrounds(container)).toEqual([...Array(3).fill("acle"), ...Array(2).fill("aclePlayoff"), ...Array(12).fill("-"), ...Array(3).fill("relegation")]);
    expect(legend(container)).toBe("ACLE本大会圏：1〜3位 ／ ACLEプレーオフ圏：4〜5位 ／ 降格圏：18〜20位");
  });

  it("2020 の J1：2 位・3 位の下の線と凡例「ACL本大会圏：1〜2位 ／ ACLプレーオフ圏：3位」だけが出る", () => {
    const { container } = renderTable(data("2020", "j1", 18));
    expect(lines(container)).toEqual([
      [2, "acl"],
      [3, "aclPlayoff"],
    ]);
    expect(legend(container)).toBe("ACL本大会圏：1〜2位 ／ ACLプレーオフ圏：3位");
  });

  it.each([
    ["2026-2027", "j2"],
    ["2026-2027", "j3"],
    ["2023", "j2"],
  ] as const)("%s の %s の表には ACL 圏が出ない", (seasonId, category) => {
    const { container } = renderTable(data(seasonId, category, 20));
    const kinds = [...lines(container).map((l) => l[1]), ...backgrounds(container)];
    expect(kinds.some((k) => ACL_KINDS.includes(String(k)))).toBe(false);
    expect(legend(container) ?? "").not.toMatch(/ACL/);
  });

  it("J1 の「ホーム」の表には ACL 圏が出ない", () => {
    const { container } = renderTable(data("2023", "j1", 18), "home");
    expect(lines(container)).toEqual([]);
    expect(backgrounds(container).every((b) => b === "-")).toBe(true);
    expect(legend(container)).toBeNull();
  });

  it("圏の色：ライトは --zone-acl #5b3fb0・--zone-acl-playoff #a3307f・--zone-acl2 #0e7477、ダークは #a48ef0・#e88bcf・#4cc0c4", () => {
    const text = css();
    const root = text.slice(text.indexOf(":root {"), text.indexOf("}", text.indexOf(":root {")));
    expect(root).toMatch(/--zone-acl:\s*#5b3fb0;/);
    expect(root).toMatch(/--zone-acl-playoff:\s*#a3307f;/);
    expect(root).toMatch(/--zone-acl2:\s*#0e7477;/);
    const darkStart = text.indexOf("@media (prefers-color-scheme: dark)");
    const dark = text.slice(darkStart, text.indexOf("\n}\n", darkStart));
    expect(dark).toMatch(/--zone-acl:\s*#a48ef0;/);
    expect(dark).toMatch(/--zone-acl-playoff:\s*#e88bcf;/);
    expect(dark).toMatch(/--zone-acl2:\s*#4cc0c4;/);
  });

  it.each([
    ["acl", "--zone-acl"],
    ["acle", "--zone-acl"],
    ["aclPlayoff", "--zone-acl-playoff"],
    ["aclePlayoff", "--zone-acl-playoff"],
    ["acl2", "--zone-acl2"],
  ])("「%s」の線は %s の 2px、背景はその色の 8%、凡例の横線もその色", (kind, token) => {
    const t = token.replace(/-/g, "\\-");
    // 同じ色の種類はセレクタをまとめて書けるので、対象のセレクタのあとに続くセレクタを許す
    const rest = "(?:,\\s*[^{]+)?";
    expect(css()).toMatch(new RegExp(`\\.standings tr\\.zone-line-${kind} td${rest}\\s*\\{\\s*border-bottom:\\s*2px solid var\\(${t}\\);`));
    expect(css()).toMatch(
      new RegExp(`\\.standings tr\\.zone-row-${kind} td${rest}\\s*\\{\\s*background:\\s*color-mix\\(in srgb, var\\(${t}\\) 8%, var\\(--bg\\)\\);`),
    );
    expect(css()).toMatch(new RegExp(`\\.zone-legend-mark-${kind}${rest}\\s*\\{\\s*border-top-color:\\s*var\\(${t}\\);`));
  });
});
