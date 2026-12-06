import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ResultsPageBody } from "@/components/ResultsPageBody";
import { CATEGORY_LABELS } from "@/lib/config";
import { getSeason, isCategory } from "@/lib/data";
import { descriptionMetadata, resultsDescription } from "@/lib/pageDescriptions";
import { CATEGORIES } from "@/lib/types";
import { canonicalMetadata } from "@/lib/canonical";
import { resultsPath } from "@/lib/seasons";

// 画面 5：対戦表（spec 4 章）。generateStaticParams に無いカテゴリは 404
export const dynamicParams = false;

export function generateStaticParams() {
  return CATEGORIES.map((category) => ({ category }));
}

export async function generateMetadata({ params }: PageProps<"/[category]/results">): Promise<Metadata> {
  const { category } = await params;
  if (!isCategory(category)) return {};
  return {
    title: `${CATEGORY_LABELS[category]} 対戦表｜TableTrace`,
    ...descriptionMetadata(resultsDescription(getSeason(category).season, category)),
    ...canonicalMetadata(resultsPath(getSeason(category).season, category)),
  };
}

export default async function ResultsPage({ params }: PageProps<"/[category]/results">) {
  const { category } = await params;
  if (!isCategory(category)) notFound();
  return <ResultsPageBody data={getSeason(category)} />;
}
