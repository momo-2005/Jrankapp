// @vitest-environment node
import type { Metadata } from "next";
import { describe, expect, it } from "vitest";
import { metadata as layoutMetadata } from "@/app/layout";
import { generateMetadata as categoryMetadata } from "@/app/[category]/page";
import { generateMetadata as clubMetadata } from "@/app/[category]/clubs/[clubId]/page";
import { generateMetadata as pastCategoryMetadata } from "@/app/seasons/[season]/[category]/page";
import { generateMetadata as pastClubMetadata } from "@/app/seasons/[season]/[category]/clubs/[clubId]/page";
import { generateMetadata as resultsMetadata } from "@/app/[category]/results/page";
import { generateMetadata as compareMetadata } from "@/app/compare/page";
import { generateMetadata as cupMetadata } from "@/app/cups/[cupId]/page";
import { getPastSeason, getSeason } from "@/lib/data";
import {
  categoryDescription,
  clubDescription,
  COMPARE_DESCRIPTION,
  DEFAULT_DESCRIPTION,
  resultsDescription,
} from "@/lib/pageDescriptions";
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

describe("AC129 説明文の先頭に状況の文", () => {
  it("画面 1（現行 /j1）は categoryStatus のすぐあとに AC120 の画面 1 の文", async () => {
    const data = getSeason("j1");
    const meta = await categoryMetadata({ params: Promise.resolve({ category: "j1" }), searchParams: noQuery } as never);
    expect(descriptionOf(meta)).toBe(categoryStatus(data) + categoryDescription(data.season, "j1"));
  });

  it("画面 1（過去 /seasons/2025/j2）も同じ", async () => {
    const data = getPastSeason("2025", "j2")!;
    const meta = await pastCategoryMetadata({
      params: Promise.resolve({ season: "2025", category: "j2" }),
      searchParams: noQuery,
    } as never);
    expect(descriptionOf(meta)).toBe(categoryStatus(data) + categoryDescription("2025", "j2"));
  });

  it("画面 3（現行 /j1/clubs/urawa）は clubStatus のすぐあとに AC120 の画面 3 の文", async () => {
    const data = getSeason("j1");
    const meta = await clubMetadata({ params: Promise.resolve({ category: "j1", clubId: "urawa" }) } as never);
    expect(descriptionOf(meta)).toBe(clubStatus(data, "urawa") + clubDescription("浦和レッズ", data.season, "j1"));
  });

  it("画面 3（過去 /seasons/2025/j2/clubs/{クラブ}）も同じ", async () => {
    const data = getPastSeason("2025", "j2")!;
    const club = data.clubs[0];
    const meta = await pastClubMetadata({
      params: Promise.resolve({ season: "2025", category: "j2", clubId: club.clubId }),
    } as never);
    expect(descriptionOf(meta)).toBe(clubStatus(data, club.clubId) + clubDescription(club.name, "2025", "j2"));
  });

  it("画面 4・5・6・layout の既定の説明文は変わらない（状況の文が付かない）", async () => {
    const results = await resultsMetadata({ params: Promise.resolve({ category: "j1" }) } as never);
    expect(descriptionOf(results)).toBe(resultsDescription(getSeason("j1").season, "j1"));
    const compare = await compareMetadata({ searchParams: noQuery } as never);
    expect(descriptionOf(compare)).toBe(COMPARE_DESCRIPTION);
    const cup = await cupMetadata({ params: Promise.resolve({ cupId: "emperors" }) } as never);
    expect(descriptionOf(cup)).toBe("天皇杯 2026 のラウンドごとの試合と結果。");
    expect(descriptionOf(layoutMetadata)).toBe(DEFAULT_DESCRIPTION);
  });
});
