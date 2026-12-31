import { readFileSync } from "node:fs";
import path from "node:path";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CategoryPageBody } from "@/components/CategoryPageBody";
import { ClubActions } from "@/components/ClubActions";
import { getSeason } from "@/lib/data";
import { NARROW_QUERY } from "@/lib/media";
import { narrowRules } from "./mobileCss";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn() }), usePathname: () => "/j1" }));

// CSV は実際に作り、ダウンロード（a 要素のクリック）だけを差しかえて中身を受け取る
const downloads = vi.hoisted(() => [] as { filename: string; text: string }[]);
vi.mock("@/lib/csv", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/csv")>();
  return { ...actual, downloadCsv: (file: { filename: string; text: string }) => downloads.push(file) };
});

const css = readFileSync(path.join(process.cwd(), "app/globals.css"), "utf8");
const data = getSeason("j1");

function setWidth(narrow: boolean) {
  vi.stubGlobal(
    "matchMedia",
    vi.fn((query: string) => ({ matches: narrow && query === NARROW_QUERY, media: query, addEventListener: vi.fn(), removeEventListener: vi.fn() })),
  );
}

/** 「…」（または共有）のボタンを押して開いた一覧の項目の名前 */
function openMenu(name: string) {
  fireEvent.click(screen.getByRole("button", { name }));
  const menu = screen.getByRole("list", { name: name === "共有" ? "共有の方法" : name });
  return { menu, items: within(menu).getAllByRole("button").map((b) => b.textContent) };
}

/** 中身の下のダウンロードの行の CSV ボタン（760px 未満は CSS で隠す .page-csv） */
const bottomCsv = (container: HTMLElement) => container.querySelector<HTMLButtonElement>("button.page-csv")!;

beforeEach(() => {
  downloads.length = 0;
  window.history.replaceState(null, "", "/j1");
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

// AC171：「…」メニュー（spec「全画面共通：スマホの画面」のフェーズ 4）
describe("AC171 「…」メニュー", () => {
  it("760px 未満の /j1：共有のボタンの代わりに「共有・ダウンロード」があり、共有の方法と区切り線と「推移 CSV」が並ぶ。中身は下の CSV ボタンと同じ", () => {
    setWidth(true);
    const { container } = render(<CategoryPageBody data={data} />);
    expect(screen.queryByRole("button", { name: "共有" })).toBeNull();
    const { menu, items } = openMenu("共有・ダウンロード");
    expect(items).toEqual(["X でポスト", "LINE で送る", "リンクをコピー", "推移 CSV"]);
    expect(within(menu).getByRole("separator")).toBeInTheDocument();

    fireEvent.click(within(menu).getByRole("button", { name: "推移 CSV" }));
    fireEvent.click(bottomCsv(container));
    expect(downloads).toHaveLength(2);
    expect(downloads[0]).toEqual(downloads[1]);
    // 「選択中のクラブを比較」は今の場所（.page-csv でない）に残す（初めは全クラブなので押せない表示。AC166）
    const compare = screen.getByText("選択中のクラブを比較");
    expect(compare).not.toHaveClass("page-csv");
    expect(compare.closest(".page-actions")).toBe(bottomCsv(container).closest(".page-actions"));
  });

  it("760px 未満の /j1/standings：一覧の CSV は「順位表 CSV」で、中身は下の CSV ボタンと同じ", () => {
    setWidth(true);
    window.history.replaceState(null, "", "/j1/standings");
    const { container } = render(<CategoryPageBody data={data} section="standings" />);
    const { menu, items } = openMenu("共有・ダウンロード");
    expect(items.at(-1)).toBe("順位表 CSV");
    fireEvent.click(within(menu).getByRole("button", { name: "順位表 CSV" }));
    fireEvent.click(bottomCsv(container));
    expect(downloads[0].filename).toMatch(/^tabletrace_.+_j1_r\d+\.csv$/);
    expect(downloads[0]).toEqual(downloads[1]);
  });

  it("760px 未満の画面 3：一覧の CSV は「試合一覧 CSV」で、中身は下の CSV ボタンと同じ。「比較に追加」は残す", () => {
    setWidth(true);
    const clubId = data.clubs[0].clubId;
    const { container } = render(<ClubActions data={data} clubId={clubId} />);
    const { menu, items } = openMenu("共有・ダウンロード");
    expect(items.at(-1)).toBe("試合一覧 CSV");
    fireEvent.click(within(menu).getByRole("button", { name: "試合一覧 CSV" }));
    fireEvent.click(bottomCsv(container));
    expect(downloads[0]).toEqual(downloads[1]);
    expect(screen.getByRole("link", { name: "比較に追加" })).toBeInTheDocument();
  });

  it("760px 以上は今までどおり：ボタンは「共有」で、一覧に CSV も区切り線も無い", () => {
    setWidth(false);
    render(<CategoryPageBody data={data} />);
    expect(screen.queryByRole("button", { name: "共有・ダウンロード" })).toBeNull();
    const { menu, items } = openMenu("共有");
    expect(items).toEqual(["X でポスト", "LINE で送る", "リンクをコピー"]);
    expect(within(menu).queryByRole("separator")).toBeNull();
  });

  it("globals.css：max-width: 759px の中で、下の CSV ボタン（.page-csv）と CSV しか無い行を隠す", () => {
    const rules = narrowRules(css);
    expect(rules.get(".page-csv")).toMatch(/display:\s*none/);
    expect(rules.get(".page-actions-csv-only")).toMatch(/display:\s*none/);
  });
});
