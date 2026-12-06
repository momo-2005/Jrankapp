// @vitest-environment node
import type { Metadata } from "next";
import { describe, expect, it } from "vitest";
import { generateMetadata as standingsMetadata } from "@/app/[category]/standings/page";
import { generateMetadata as matchesMetadata } from "@/app/[category]/matches/page";
import { generateMetadata as attackDefenseMetadata } from "@/app/[category]/attack-defense/page";
import { generateMetadata as resultsMetadata } from "@/app/[category]/results/page";
import { generateMetadata as pastStandingsMetadata } from "@/app/seasons/[season]/[category]/standings/page";
import { generateMetadata as pastResultsMetadata } from "@/app/seasons/[season]/[category]/results/page";
import { getPastSeason, getSeason } from "@/lib/data";
import { categoryStatus } from "@/lib/pageStatus";

const params = (p: Record<string, string>) => ({ params: Promise.resolve(p), searchParams: Promise.resolve({}) }) as never;

/** title・og:title・twitter:title がどれも同じ文であることを確かめて、その文を返す */
function titleOf(meta: Metadata): string {
  expect(typeof meta.title).toBe("string");
  expect((meta.openGraph as { title?: string } | undefined)?.title).toBe(meta.title);
  expect((meta.twitter as { title?: string } | undefined)?.title).toBe(meta.title);
  return meta.title as string;
}

/** description・og:description・twitter:description がどれも同じ文であることを確かめて、その文を返す */
function descriptionOf(meta: Metadata): string {
  expect(typeof meta.description).toBe("string");
  expect((meta.openGraph as { description?: string } | undefined)?.description).toBe(meta.description);
  expect((meta.twitter as { description?: string } | undefined)?.description).toBe(meta.description);
  return meta.description as string;
}

// AC136：セクションのページのタイトルと説明文（実データの J3 は消化済みの試合があるので、どのページも置かれる）
describe("AC136 セクションのページのタイトルと説明文", () => {
  it("タイトルは「{カテゴリ} {ページの名前} {シーズン表記}｜Jリーグ｜TableTrace」", async () => {
    expect(titleOf(await standingsMetadata(params({ category: "j3" })))).toBe("J3 順位表 2026–27｜Jリーグ｜TableTrace");
    expect(titleOf(await matchesMetadata(params({ category: "j3" })))).toBe("J3 試合結果・日程 2026–27｜Jリーグ｜TableTrace");
    expect(titleOf(await attackDefenseMetadata(params({ category: "j3" })))).toBe("J3 得点・失点 2026–27｜Jリーグ｜TableTrace");
    expect(titleOf(await resultsMetadata(params({ category: "j3" })))).toBe("J3 対戦表 2026–27｜Jリーグ｜TableTrace");
    expect(titleOf(await pastStandingsMetadata(params({ season: "2025", category: "j2" })))).toBe("J2 順位表 2025｜Jリーグ｜TableTrace");
    expect(titleOf(await pastResultsMetadata(params({ season: "2025", category: "j2" })))).toBe("J2 対戦表 2025｜Jリーグ｜TableTrace");
  });

  it("説明文は状況の文で始まり、ページごとの文が続く", async () => {
    const status = categoryStatus(getSeason("j3"));
    expect(descriptionOf(await standingsMetadata(params({ category: "j3" })))).toBe(
      `${status}J3 2026–27 シーズンの節ごとの順位表。ホーム・アウェイ・直近 5 試合の順位表も見られます。`,
    );
    expect(descriptionOf(await matchesMetadata(params({ category: "j3" })))).toBe(`${status}J3 2026–27 シーズンの節ごとの試合結果と日程。`);
    expect(descriptionOf(await attackDefenseMetadata(params({ category: "j3" })))).toBe(
      `${status}J3 2026–27 シーズンの全クラブの得点と失点を、散布図で比べられます。`,
    );
    const pastStatus = categoryStatus(getPastSeason("2025", "j2")!);
    expect(descriptionOf(await pastStandingsMetadata(params({ season: "2025", category: "j2" })))).toBe(
      `${pastStatus}J2 2025 シーズンの節ごとの順位表。ホーム・アウェイ・直近 5 試合の順位表も見られます。`,
    );
  });
});
