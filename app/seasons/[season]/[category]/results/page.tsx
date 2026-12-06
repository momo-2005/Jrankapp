import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ResultsPageBody } from "@/components/ResultsPageBody";
import { PAST_SEASONS } from "@/lib/config";
import { getPastSeason } from "@/lib/data";
import { resultsDescription } from "@/lib/pageDescriptions";
import { sectionPageTitle } from "@/lib/pageTitles";
import { resultsPath } from "@/lib/seasons";
import { canonicalMetadata } from "@/lib/canonical";

type Props = PageProps<"/seasons/[season]/[category]/results">;

// 過去シーズンの画面 5（spec 4 章）。データの無いシーズン・カテゴリは 404。
// 現行シーズンの /seasons/{SEASON}/... は next.config.ts のリダイレクトで /[category]/results へ送る
export const dynamicParams = false;

export function generateStaticParams() {
  return Object.entries(PAST_SEASONS).flatMap(([season, categories]) =>
    categories.filter((category) => getPastSeason(season, category)).map((category) => ({ season, category })),
  );
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { season, category } = await params;
  const data = getPastSeason(season, category);
  if (!data) return {};
  // タイトルは「J2 対戦表 2025｜Jリーグ｜TableTrace」（spec「画面 1：セクションのページ」。AC136）
  const title = sectionPageTitle("results", data.season, data.category);
  const description = resultsDescription(data.season, data.category);
  return {
    title,
    description,
    openGraph: { title, description },
    twitter: { title, description },
    ...canonicalMetadata(resultsPath(data.season, data.category)),
  };
}

export default async function PastResultsPage({ params }: Props) {
  const { season, category } = await params;
  const data = getPastSeason(season, category);
  if (!data) notFound();
  return <ResultsPageBody data={data} />;
}
