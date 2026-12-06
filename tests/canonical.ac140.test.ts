// @vitest-environment node
import type { Metadata } from "next";
import { describe, expect, it } from "vitest";
import { metadata as layoutMetadata } from "@/app/layout";
import { metadata as homeMetadata } from "@/app/page";
import { metadata as notFoundMetadata } from "@/app/not-found";
import { metadata as privacyMetadata } from "@/app/privacy/page";
import { metadata as settingsMetadata } from "@/app/settings/page";
import { generateMetadata as categoryMetadata } from "@/app/[category]/page";
import { generateMetadata as resultsMetadata } from "@/app/[category]/results/page";
import { generateMetadata as clubMetadata } from "@/app/[category]/clubs/[clubId]/page";
import { generateMetadata as pastCategoryMetadata } from "@/app/seasons/[season]/[category]/page";
import { generateMetadata as pastResultsMetadata } from "@/app/seasons/[season]/[category]/results/page";
import { generateMetadata as pastClubMetadata } from "@/app/seasons/[season]/[category]/clubs/[clubId]/page";
import { generateMetadata as compareMetadata } from "@/app/compare/page";
import { generateMetadata as cupMetadata } from "@/app/cups/[cupId]/page";
import { generateMetadata as pastCupMetadata } from "@/app/cups/[cupId]/seasons/[season]/page";
import { getPastSeason, getSeason } from "@/lib/data";

/** generateMetadata の引数（テストでは params・searchParams だけを渡す） */
function props<T extends (...args: never[]) => unknown>(params: object, searchParams: object = {}): Parameters<T>[0] {
  return { params: Promise.resolve(params), searchParams: Promise.resolve(searchParams) } as Parameters<T>[0];
}

function canonicalOf(meta: Metadata): unknown {
  return meta.alternates?.canonical;
}

describe("AC140 正規の URL", () => {
  it("layout の metadataBase は siteUrl() で、layout 自身は canonical を持たない（404 に引き継がない）", () => {
    expect(layoutMetadata.metadataBase).toBeInstanceOf(URL);
    expect(canonicalOf(layoutMetadata)).toBeUndefined();
  });

  it("404 のページには canonical が無い", () => {
    expect(canonicalOf(notFoundMetadata)).toBeUndefined();
  });

  it("ホームページは `/`（?date= は付けない）。layout の title・description は消さない", () => {
    const home: Metadata = homeMetadata;
    expect(canonicalOf(home)).toBe("/");
    expect(home.title).toBeUndefined();
    expect(home.description).toBeUndefined();
  });

  it("/j1?view=rank&clubs=a は /j1", async () => {
    const clubId = getSeason("j1").clubs[0].clubId;
    const meta = await categoryMetadata(props<typeof categoryMetadata>({ category: "j1" }, { view: "rank", clubs: clubId }));
    expect(canonicalOf(meta)).toBe("/j1");
  });

  it("過去シーズンの画面 1・画面 5・画面 3 はそれぞれ自身のパス", async () => {
    const clubId = getPastSeason("2025", "j2")!.clubs[0].clubId;
    expect(canonicalOf(await pastCategoryMetadata(props<typeof pastCategoryMetadata>({ season: "2025", category: "j2" }, { view: "rank" })))).toBe(
      "/seasons/2025/j2",
    );
    expect(canonicalOf(await pastResultsMetadata(props<typeof pastResultsMetadata>({ season: "2025", category: "j2" })))).toBe(
      "/seasons/2025/j2/results",
    );
    expect(canonicalOf(await pastClubMetadata(props<typeof pastClubMetadata>({ season: "2025", category: "j2", clubId })))).toBe(
      `/seasons/2025/j2/clubs/${clubId}`,
    );
  });

  it("現行シーズンの画面 5・画面 3", async () => {
    const clubId = getSeason("j1").clubs[0].clubId;
    expect(canonicalOf(await resultsMetadata(props<typeof resultsMetadata>({ category: "j1" })))).toBe("/j1/results");
    expect(canonicalOf(await clubMetadata(props<typeof clubMetadata>({ category: "j1", clubId })))).toBe(`/j1/clubs/${clubId}`);
  });

  it("/compare?items=… は /compare", async () => {
    const meta = await compareMetadata(props<typeof compareMetadata>({}, { items: "2026-2027:j1:x" }));
    expect(canonicalOf(meta)).toBe("/compare");
  });

  it("画面 6 は /cups/{cupId}・/cups/{cupId}/seasons/{season}", async () => {
    expect(canonicalOf(await cupMetadata(props<typeof cupMetadata>({ cupId: "emperors" })))).toBe("/cups/emperors");
    expect(canonicalOf(await pastCupMetadata(props<typeof pastCupMetadata>({ cupId: "acle", season: "2024-2025" })))).toBe(
      "/cups/acle/seasons/2024-2025",
    );
  });

  it("設定・プライバシーポリシーは自身のパス", () => {
    expect(canonicalOf(settingsMetadata)).toBe("/settings");
    expect(canonicalOf(privacyMetadata)).toBe("/privacy");
  });
});
