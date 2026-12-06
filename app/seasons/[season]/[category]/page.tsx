import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CategoryPageBody } from "@/components/CategoryPageBody";
import { PAST_SEASONS } from "@/lib/config";
import { getPastSeason } from "@/lib/data";
import { categoryOgPath, ogMetadata } from "@/lib/og";
import { categoryDescription } from "@/lib/pageDescriptions";
import { categoryStatus } from "@/lib/pageStatus";
import { categoryTitle } from "@/lib/pageTitles";
import { canonicalMetadata } from "@/lib/canonical";
import { categoryPath } from "@/lib/seasons";

type Props = PageProps<"/seasons/[season]/[category]">;

// 過去シーズンの画面 1（spec 4 章）。データの無いシーズン・カテゴリは 404。
// 現行シーズンの /seasons/{SEASON}/... は next.config.ts のリダイレクトで /[category] へ送る
export const dynamicParams = false;

export function generateStaticParams() {
  return Object.entries(PAST_SEASONS).flatMap(([season, categories]) =>
    categories.filter((category) => getPastSeason(season, category)).map((category) => ({ season, category })),
  );
}

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const { season, category } = await params;
  const data = getPastSeason(season, category);
  if (!data) return {};
  const title = categoryTitle(data.season, data.category);
  return {
    ...ogMetadata(title, categoryOgPath(data, await searchParams), categoryStatus(data) + categoryDescription(data.season, data.category)),
    ...canonicalMetadata(categoryPath(data.season, data.category)),
  };
}

export default async function PastCategoryPage({ params }: Props) {
  const { season, category } = await params;
  const data = getPastSeason(season, category);
  if (!data) notFound();
  return <CategoryPageBody data={data} />;
}
