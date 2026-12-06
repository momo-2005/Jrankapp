import { render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { SeasonData } from "@/lib/types";
import { FIXTURES } from "./uiFixture";

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn() }), usePathname: () => "/" }));
vi.mock("next/server", () => ({ connection: vi.fn(async () => {}) }));

/** 消化済みの試合が無い J3（開幕前） */
const fresh = (base: SeasonData): SeasonData => ({
  ...base,
  matches: base.matches.filter((m) => m.status !== "finished").map((m) => ({ ...m, status: "scheduled" as const })),
});

const data = vi.hoisted(() => ({ current: {} as Record<string, SeasonData> }));
vi.mock("@/lib/data", () => ({
  getSeason: (c: string) => data.current[c],
  getAllSeasons: () => Object.values(data.current),
}));
data.current = { j1: FIXTURES.j1, j2: FIXTURES.j2, j3: fresh(FIXTURES.j3) };

const { default: Home, metadata } = await import("@/app/page");
const layout = await import("@/app/layout");

const open = async () => render(await Home({ searchParams: Promise.resolve({}) } as never));

// AC142：トップページの見出し
describe("AC142 トップページの見出し", () => {
  it("h1 は「Jリーグ 勝ち点・順位推移」の 1 つだけ。その後ろに 日程・結果の見出しの行 → 日付の切り替え が続き、各カテゴリの順位のまとまりは無い", async () => {
    const { container } = await open();
    expect(screen.getAllByRole("heading", { level: 1 }).map((h) => h.textContent)).toEqual(["Jリーグ 勝ち点・順位推移"]);
    const order = [
      screen.getByRole("heading", { level: 1 }),
      container.querySelector(".home-head")!,
      screen.getByRole("navigation", { name: "日付の切り替え" }),
    ];
    for (let i = 1; i < order.length; i++) {
      expect(order[i - 1].compareDocumentPosition(order[i]) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    }
    const head = container.querySelector<HTMLElement>(".home-head")!;
    expect(within(head).getByRole("heading", { level: 2, name: "日程・結果" })).toBeInTheDocument();
    expect(within(head).getByRole("button", { name: "カレンダー" })).toBeInTheDocument();
    expect(container.querySelector(".home-categories")).toBeNull();
    for (const name of ["J1 2026–27", "J2 2026–27", "J3 2026–27"]) expect(screen.queryByRole("heading", { name })).toBeNull();
  });

  it("<title> は「TableTrace｜Jリーグ 勝ち点・順位推移」のまま（トップページは layout の title を使う）", () => {
    expect(layout.metadata.title).toBe("TableTrace｜Jリーグ 勝ち点・順位推移");
    expect(metadata).not.toHaveProperty("title");
  });
});
