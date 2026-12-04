import { render } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { clubStatus } from "@/lib/pageStatus";
import { getSeason } from "@/lib/data";
import { match, season } from "./helpers";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  usePathname: () => "/j1/clubs/urawa",
  useSearchParams: () => new URLSearchParams(),
  redirect: vi.fn(),
  notFound: vi.fn(() => {
    throw new Error("NOT_FOUND");
  }),
}));

// 第 3 節まで終わったデータ：a は 2 勝 1 分 0 敗（勝ち点 7）で 2 位（首位は 3 勝の d）
const threeRounds = () =>
  season(
    ["a", "b", "c", "d"],
    [
      match(1, "a", "b", [1, 0]),
      match(1, "d", "c", [1, 0]),
      match(2, "a", "c", [0, 0]),
      match(2, "d", "b", [1, 0]),
      match(3, "a", "c", [1, 0]),
      match(3, "b", "d", [0, 1]),
      match(4, "a", "d"),
    ],
  );

describe("AC128 画面 3 の状況の文", () => {
  it("L＝0 のデータで「{クラブ名}の 2026–27 シーズンは開幕前です。」", () => {
    expect(clubStatus(season(["a", "b"], [match(1, "a", "b")]), "a")).toBe("a FCの 2026–27 シーズンは開幕前です。");
  });

  it("現行シーズン・第 3 節終了時点で 2 位・勝ち点 7・2 勝 1 分 0 敗", () => {
    expect(clubStatus(threeRounds(), "a")).toBe("a FCは、第3節終了時点で2位（勝ち点7・2勝1分0敗）。");
  });

  it("2025 年のデータは「{クラブ名}の最終順位は{順位}位（勝ち点…・…勝…分…敗）。」", () => {
    const data = { ...threeRounds(), season: "2025" };
    expect(clubStatus(data, "a")).toBe("a FCの最終順位は2位（勝ち点7・2勝1分0敗）。");
  });

  it("画面 3 の .club-season のすぐ次の要素が p.page-status で、中身が clubStatus の文", async () => {
    window.history.replaceState(null, "", "/j1/clubs/urawa");
    const { default: ClubPage } = await import("@/app/[category]/clubs/[clubId]/page");
    const { container } = render(
      await ClubPage({ params: Promise.resolve({ category: "j1", clubId: "urawa" }), searchParams: Promise.resolve({}) } as never),
    );
    const next = container.querySelector(".club-season")!.nextElementSibling!;
    expect(next.tagName).toBe("P");
    expect(next.className).toBe("page-status");
    expect(next.textContent).toBe(clubStatus(getSeason("j1"), "urawa"));
  });
});
