import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ResultsPageBody } from "@/components/ResultsPageBody";
import { getSeason, isCategory } from "@/lib/data";
import { resultsDescription } from "@/lib/pageDescriptions";
import { sectionPageTitle } from "@/lib/pageTitles";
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
  const { season } = getSeason(category);
  // タイトルは「J1 対戦表 2026–27｜Jリーグ｜TableTrace」（spec「画面 1：セクションのページ」。AC136）
  const title = sectionPageTitle("results", season, category);
  const description = resultsDescription(season, category);
  return {
    title,
    description,
    openGraph: { title, description },
    twitter: { title, description },
    ...canonicalMetadata(resultsPath(season, category)),
  };
}

export default async function ResultsPage({ params }: PageProps<"/[category]/results">) {
  const { category } = await params;
  if (!isCategory(category)) notFound();
  return <ResultsPageBody data={getSeason(category)} />;
}
