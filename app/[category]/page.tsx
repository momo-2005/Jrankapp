import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CategoryPageBody } from "@/components/CategoryPageBody";
import { datasetKey } from "@/lib/compare";
import { loadCompare, loadRankLines } from "@/lib/compareData";
import { getSeason, isCategory } from "@/lib/data";
import { categoryOgPath, ogMetadata } from "@/lib/og";
import { categoryDescription } from "@/lib/pageDescriptions";
import { categoryStatus } from "@/lib/pageStatus";
import { categoryTitle } from "@/lib/pageTitles";
import { pastLineOf } from "@/lib/pastView";
import { CATEGORIES } from "@/lib/types";
import { canonicalMetadata } from "@/lib/canonical";
import { categoryPath } from "@/lib/seasons";

// generateStaticParams に無いカテゴリは、描画せずに 404 を返す
export const dynamicParams = false;

export function generateStaticParams() {
  return CATEGORIES.map((category) => ({ category }));
}

// クエリ（グラフの種類・クラブ選択）を OG 画像に入れるため、リクエストごとに描く（spec 4 章「全画面共通：共有」）
export async function generateMetadata({ params, searchParams }: PageProps<"/[category]">): Promise<Metadata> {
  const { category } = await params;
  if (!isCategory(category)) return {};
  const data = getSeason(category);
  const title = categoryTitle(data.season, category);
  return {
    ...ogMetadata(title, categoryOgPath(data, await searchParams), categoryStatus(data) + categoryDescription(data.season, category)),
    ...canonicalMetadata(categoryPath(data.season, category)),
  };
}

export default async function CategoryPage({ params, searchParams }: PageProps<"/[category]">) {
  const { category } = await params;
  if (!isCategory(category)) notFound();
  // 「過去と比較」の項目（items）が使う、ほかのシーズン・カテゴリのデータ（spec 4 章 画面 1。AC149）
  const query = await searchParams;
  const view = Array.isArray(query.view) ? query.view[0] : query.view;
  const data = getSeason(category);
  const pastDatasets = view === "past" ? loadCompare({ items: query.items }).datasets : {};
  // このページのデータは本体と一緒に送るので、重ねて送らない
  delete pastDatasets[datasetKey(data.season, data.category)];
  // 「過去と比較」の URL の lines のライン（ほかのカテゴリ・年ごとも。値だけを送る。AC156）
  const linesQuery = Array.isArray(query.lines) ? query.lines[0] : query.lines;
  const pastLines =
    view === "past" && linesQuery !== undefined
      ? loadRankLines(linesQuery).rankLines.map((line) => pastLineOf(line, category))
      : [];
  return <CategoryPageBody data={data} pastDatasets={pastDatasets} pastLines={pastLines} />;
}
