// @vitest-environment node
import type { Metadata } from "next";
import { describe, expect, it } from "vitest";
import { metadata as layoutMetadata } from "@/app/layout";
import { generateMetadata as categoryMetadata } from "@/app/[category]/page";
import { generateMetadata as clubMetadata } from "@/app/[category]/clubs/[clubId]/page";
import { generateMetadata as resultsMetadata } from "@/app/[category]/results/page";
import { generateMetadata as pastCategoryMetadata } from "@/app/seasons/[season]/[category]/page";
import { generateMetadata as compareMetadata } from "@/app/compare/page";
import { generateMetadata as cupMetadata } from "@/app/cups/[cupId]/page";
import { getSeason } from "@/lib/data";
import { PRIVACY_DESCRIPTION } from "@/lib/pageDescriptions";
import { categoryStatus, clubStatus } from "@/lib/pageStatus";

const noQuery = Promise.resolve({});

/** description・og:description・twitter:description がどれも同じ文であることを確かめて、その文を返す */
function descriptionOf(meta: Metadata): string {
  const description = meta.description;
  expect(typeof description).toBe("string");
  expect((meta.openGraph as { description?: string } | undefined)?.description).toBe(description);
  expect((meta.twitter as { description?: string } | undefined)?.description).toBe(description);
  return description as string;
}

describe("AC120 ページごとの説明文", () => {
  it("ルートの layout の既定", () => {
    expect(descriptionOf(layoutMetadata)).toBe(
      "J1・J2・J3 の勝ち点と順位の推移を、節ごとのグラフで見られる非公式サイト。日程・結果、節ごとの順位表、クラブごとの記録、過去シーズンとの比較も見られます。",
    );
  });

  it("画面 1（現行 /j1・過去 /seasons/2025/j2）", async () => {
    const j1 = await categoryMetadata({ params: Promise.resolve({ category: "j1" }), searchParams: noQuery } as never);
    expect(descriptionOf(j1)).toBe(
      categoryStatus(getSeason("j1")) +
        "J1 2026–27 シーズンの勝ち点推移・順位推移を、節ごとのグラフで。節ごとの順位表と試合結果、攻撃と守備の散布図も見られます。",
    );
    const past = await pastCategoryMetadata({
      params: Promise.resolve({ season: "2025", category: "j2" }),
      searchParams: noQuery,
    } as never);
    expect(descriptionOf(past).startsWith("最終順位は1位が")).toBe(true);
    expect(descriptionOf(past)).toContain("J2 2025 シーズンの勝ち点推移");
  });

  it("画面 3（/j1/clubs/urawa）", async () => {
    const meta = await clubMetadata({ params: Promise.resolve({ category: "j1", clubId: "urawa" }) } as never);
    expect(descriptionOf(meta)).toBe(
      clubStatus(getSeason("j1"), "urawa") + "浦和レッズ（J1）の 2026–27 シーズンの勝ち点・順位の推移、試合結果、記録、対戦成績。",
    );
  });

  it("画面 5（/j1/results）", async () => {
    const meta = await resultsMetadata({ params: Promise.resolve({ category: "j1" }) } as never);
    expect(descriptionOf(meta)).toBe("J1 2026–27 シーズンの対戦表（星取表）。全クラブどうしの結果を一覧で見られます。");
  });

  it("画面 4（/compare）", async () => {
    const meta = await compareMetadata({ searchParams: noQuery } as never);
    expect(descriptionOf(meta).startsWith("シーズン・カテゴリをまたいで、最大 6 クラブの")).toBe(true);
  });

  it("画面 6（/cups/emperors）", async () => {
    const meta = await cupMetadata({ params: Promise.resolve({ cupId: "emperors" }) } as never);
    expect(descriptionOf(meta)).toBe("天皇杯 2026 のラウンドごとの試合と結果。");
  });

  it("プライバシーポリシーの説明文", () => {
    expect(PRIVACY_DESCRIPTION).toBe("TableTrace のプライバシーポリシー。アクセス解析とブラウザへの保存について説明します。");
  });
});
