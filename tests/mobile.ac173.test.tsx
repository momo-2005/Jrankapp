import { readFileSync } from "node:fs";
import path from "node:path";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NARROW_QUERY } from "@/lib/media";
import { narrowRules } from "./mobileCss";

vi.mock("next/navigation", () => ({
  notFound: vi.fn(() => {
    throw new Error("NOT_FOUND");
  }),
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  usePathname: () => "/j1/clubs/fc-tokyo",
}));

const css = readFileSync(path.join(process.cwd(), "app/globals.css"), "utf8");
const plain = css.replace(/\/\*[\s\S]*?\*\//g, "");

function setWidth(narrow: boolean) {
  vi.stubGlobal(
    "matchMedia",
    vi.fn((query: string) => ({ matches: narrow && query === NARROW_QUERY, media: query, addEventListener: vi.fn(), removeEventListener: vi.fn() })),
  );
}

/** 実データの /j1/clubs/fc-tokyo を描く */
async function renderFcTokyo() {
  const { default: ClubPage } = await import("@/app/[category]/clubs/[clubId]/page");
  const page = await ClubPage({ params: Promise.resolve({ category: "j1", clubId: "fc-tokyo" }) } as never);
  return render(page);
}

/** タブの中身の直接の子の、欄のクラス → data-tab-group */
const groups = (body: Element) =>
  [...body.children].map((el) => [el.className.split(" ").at(-1) === "progress" ? "club-charts" : el.className.split(" ").at(-1), el.getAttribute("data-tab-group")]);

beforeEach(() => window.history.replaceState(null, "", "/j1/clubs/fc-tokyo"));
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

// AC173：クラブ詳細をタブで分ける（spec「全画面共通：スマホの画面」のフェーズ 4）
describe("AC173 クラブ詳細をタブで分ける", () => {
  it("見出しの部分（「比較に追加」）の下に「表示する内容」のタブ「概要」「試合」「データ」があり、初めは「概要」", async () => {
    setWidth(true);
    const { container } = await renderFcTokyo();
    const tablist = screen.getByRole("tablist", { name: "表示する内容" });
    expect(within(tablist).getAllByRole("tab").map((t) => [t.textContent, t.getAttribute("aria-selected")])).toEqual([
      ["概要", "true"],
      ["試合", "false"],
      ["データ", "false"],
    ]);
    // HTML の順：「比較に追加」の行 → タブ → 欄
    const actions = container.querySelector(".page-actions")!;
    expect(actions.compareDocumentPosition(tablist) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(container.querySelector(".club-tab-body")).toHaveAttribute("data-tab", "overview");
  });

  it("どの欄も HTML にあり、概要＝要約・過去の似た勝ち点のクラブ・3 枚のグラフ、試合＝節ごとの一覧・対戦成績・カップ戦、データ＝記録・相性・条件別の成績・過去の順位表", async () => {
    setWidth(true);
    const { container } = await renderFcTokyo();
    const body = container.querySelector(".club-tab-body")!;
    expect(groups(body)).toEqual([
      ["club-summary", "overview"],
      ["similar-past", "overview"],
      ["club-panels", "data"],
      ["club-charts", "overview"],
      ["club-matches", "matches"],
      ["head-to-head", "matches"],
      ["club-cups", "matches"],
      ["season-trends", "data"],
    ]);
    // 記録・相性・条件別の成績は「データ」の .club-panels の中
    const panels = body.querySelector(".club-panels")!;
    for (const cls of ["club-records", "club-split", "club-situational"]) expect(panels.querySelector(`.${cls}`)).not.toBeNull();
    // 3 枚のグラフは「概要」の .club-charts の中
    expect(within(body.querySelector<HTMLElement>(".club-charts")!).getAllByRole("heading").map((h) => h.textContent)).toEqual([
      "勝ち点推移",
      "順位推移",
      "調子の推移",
    ]);
  });

  it("タブを押すと data-tab と aria-selected が変わる。URL は変えない", async () => {
    setWidth(true);
    const { container } = await renderFcTokyo();
    const body = container.querySelector(".club-tab-body")!;
    fireEvent.click(screen.getByRole("tab", { name: "試合" }));
    expect(body).toHaveAttribute("data-tab", "matches");
    expect(screen.getByRole("tab", { name: "試合" })).toHaveAttribute("aria-selected", "true");
    fireEvent.click(screen.getByRole("tab", { name: "データ" }));
    expect(body).toHaveAttribute("data-tab", "data");
    expect(window.location.pathname + window.location.search).toBe("/j1/clubs/fc-tokyo");
  });

  it("左右の矢印キーで切り替わり、フォーカスも移る（端は反対の端へ）", async () => {
    setWidth(true);
    const { container } = await renderFcTokyo();
    const body = container.querySelector(".club-tab-body")!;
    const overview = screen.getByRole("tab", { name: "概要" });
    act(() => overview.focus());
    fireEvent.keyDown(overview, { key: "ArrowRight" });
    expect(body).toHaveAttribute("data-tab", "matches");
    expect(document.activeElement).toBe(screen.getByRole("tab", { name: "試合" }));
    fireEvent.keyDown(document.activeElement!, { key: "ArrowLeft" });
    fireEvent.keyDown(document.activeElement!, { key: "ArrowLeft" });
    expect(body).toHaveAttribute("data-tab", "data");
    expect(document.activeElement).toBe(screen.getByRole("tab", { name: "データ" }));
  });

  it("760px 未満ではタブの中身が tabpanel（選んだタブが名前）、760px 以上では tabpanel にしない", async () => {
    setWidth(true);
    const narrow = await renderFcTokyo();
    expect(screen.getByRole("tabpanel")).toHaveAttribute("aria-labelledby", "club-tab-overview");
    narrow.unmount();
    setWidth(false);
    const { container } = await renderFcTokyo();
    expect(screen.queryByRole("tabpanel")).toBeNull();
    expect(container.querySelector(".club-tab-body")).not.toHaveAttribute("role");
  });

  it("globals.css：760px 以上はタブを隠し、max-width: 759px の中では選んだタブ以外の欄を隠す", () => {
    expect(plain).toMatch(/(^|\})\s*\.club-tabs\s*\{\s*display:\s*none;?\s*\}/);
    const rules = narrowRules(css);
    expect(rules.get(".club-tabs")).toMatch(/display:\s*flex/);
    expect(rules.get(".club-tabs .tab")).toMatch(/min-height:\s*44px/);
    for (const tab of ["overview", "matches", "data"]) {
      expect(rules.get(`.club-tab-body[data-tab="${tab}"] > [data-tab-group]:not([data-tab-group="${tab}"])`)).toMatch(/display:\s*none/);
    }
  });
});
