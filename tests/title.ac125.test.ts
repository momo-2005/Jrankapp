// @vitest-environment node
import type { Metadata } from "next";
import { describe, expect, it } from "vitest";
import { metadata as layoutMetadata } from "@/app/layout";
import { generateMetadata as categoryMetadata } from "@/app/[category]/page";
import { generateMetadata as clubMetadata } from "@/app/[category]/clubs/[clubId]/page";
import { generateMetadata as pastCategoryMetadata } from "@/app/seasons/[season]/[category]/page";
import { generateMetadata as pastClubMetadata } from "@/app/seasons/[season]/[category]/clubs/[clubId]/page";
import { getPastSeason } from "@/lib/data";

const noQuery = Promise.resolve({});

/** title・og:title・twitter:title がどれも同じ文であることを確かめて、その文を返す */
function titleOf(meta: Metadata): string {
  const title = meta.title;
  expect(typeof title).toBe("string");
  expect((meta.openGraph as { title?: string } | undefined)?.title).toBe(title);
  expect((meta.twitter as { title?: string } | undefined)?.title).toBe(title);
  return title as string;
}

describe("AC125 タイトルに検索される言葉", () => {
  it("/j1 は「J1 勝ち点推移グラフ・順位推移 2026–27｜Jリーグ｜TableTrace」", async () => {
    const meta = await categoryMetadata({
      params: Promise.resolve({ category: "j1" }),
      searchParams: noQuery,
    } as Parameters<typeof categoryMetadata>[0]);
    expect(titleOf(meta)).toBe("J1 勝ち点推移グラフ・順位推移 2026–27｜Jリーグ｜TableTrace");
  });

  it("/seasons/2025/j2 は「J2 勝ち点推移グラフ・順位推移 2025｜Jリーグ｜TableTrace」", async () => {
    const meta = await pastCategoryMetadata({
      params: Promise.resolve({ season: "2025", category: "j2" }),
      searchParams: noQuery,
    } as Parameters<typeof pastCategoryMetadata>[0]);
    expect(titleOf(meta)).toBe("J2 勝ち点推移グラフ・順位推移 2025｜Jリーグ｜TableTrace");
  });

  it("/j1/clubs/urawa は「浦和レッズ 勝ち点推移グラフ・順位推移 2026–27（J1）｜TableTrace」", async () => {
    const meta = await clubMetadata({
      params: Promise.resolve({ category: "j1", clubId: "urawa" }),
      searchParams: noQuery,
    } as Parameters<typeof clubMetadata>[0]);
    expect(titleOf(meta)).toBe("浦和レッズ 勝ち点推移グラフ・順位推移 2026–27（J1）｜TableTrace");
  });

  it("/seasons/2025/j2/clubs/{クラブ} は「{クラブ名} 勝ち点推移グラフ・順位推移 2025（J2）｜TableTrace」", async () => {
    const club = getPastSeason("2025", "j2")!.clubs[0];
    const meta = await pastClubMetadata({
      params: Promise.resolve({ season: "2025", category: "j2", clubId: club.clubId }),
      searchParams: noQuery,
    } as Parameters<typeof pastClubMetadata>[0]);
    expect(titleOf(meta)).toBe(`${club.name} 勝ち点推移グラフ・順位推移 2025（J2）｜TableTrace`);
  });

  it("トップの title は「TableTrace｜Jリーグ 勝ち点推移グラフ・順位推移」", () => {
    expect(layoutMetadata.title).toBe("TableTrace｜Jリーグ 勝ち点推移グラフ・順位推移");
  });
});
