import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { canonicalMetadata } from "@/lib/canonical";
import { PAST_SEASONS } from "@/lib/config";
import { getPastSeason, getSeason, isCategory } from "@/lib/data";
import { categoryOgPath, ogMetadata } from "@/lib/og";
import { sectionDescription } from "@/lib/pageDescriptions";
import { categoryStatus } from "@/lib/pageStatus";
import { sectionPageTitle } from "@/lib/pageTitles";
import { availablePages, SECTION_PAGES } from "@/lib/sections";
import { pagePath } from "@/lib/seasons";
import { CATEGORIES, type SeasonData } from "@/lib/types";
import { CategoryPageBody } from "./CategoryPageBody";

/** 推移グラフ以外のセクションのページ（spec 4 章「画面 1：セクションのページ」） */
type SubSection = "standings" | "results" | "scatter";

/** そのデータにこのページを置くか（置く条件を満たさなければ 404） */
function hasPage(data: SeasonData | undefined, section: SubSection): data is SeasonData {
  return data !== undefined && availablePages(data).includes(SECTION_PAGES[section]);
}

function metadataOf(data: SeasonData, section: SubSection): Metadata {
  const page = SECTION_PAGES[section] as "standings" | "matches" | "attack-defense";
  return {
    // OG 画像は、クエリの無い推移グラフのページと同じもの
    ...ogMetadata(
      sectionPageTitle(page, data.season, data.category),
      categoryOgPath(data, {}),
      categoryStatus(data) + sectionDescription(page, data.season, data.category),
    ),
    ...canonicalMetadata(pagePath(page, data.season, data.category)),
  };
}

/** 現行シーズンの `/[category]/{page}` */
export function currentSectionRoute(section: SubSection) {
  const dataOf = (category: string) => (isCategory(category) ? getSeason(category) : undefined);
  return {
    generateStaticParams: () => CATEGORIES.filter((category) => hasPage(getSeason(category), section)).map((category) => ({ category })),
    async generateMetadata({ params }: { params: Promise<{ category: string }> }): Promise<Metadata> {
      const data = dataOf((await params).category);
      return hasPage(data, section) ? metadataOf(data, section) : {};
    },
    async Page({ params }: { params: Promise<{ category: string }> }) {
      const data = dataOf((await params).category);
      if (!hasPage(data, section)) notFound();
      return <CategoryPageBody data={data} section={section} />;
    },
  };
}

/** 過去シーズンの `/seasons/[season]/[category]/{page}` */
export function pastSectionRoute(section: SubSection) {
  return {
    generateStaticParams: () =>
      Object.entries(PAST_SEASONS).flatMap(([season, categories]) =>
        categories.filter((category) => hasPage(getPastSeason(season, category), section)).map((category) => ({ season, category })),
      ),
    async generateMetadata({ params }: { params: Promise<{ season: string; category: string }> }): Promise<Metadata> {
      const { season, category } = await params;
      const data = getPastSeason(season, category);
      return hasPage(data, section) ? metadataOf(data, section) : {};
    },
    async Page({ params }: { params: Promise<{ season: string; category: string }> }) {
      const { season, category } = await params;
      const data = getPastSeason(season, category);
      if (!hasPage(data, section)) notFound();
      return <CategoryPageBody data={data} section={section} />;
    },
  };
}
