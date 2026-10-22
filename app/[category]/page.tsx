import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CategoryTabs } from "@/components/CategoryTabs";
import { CategoryView } from "@/components/CategoryView";
import { CATEGORY_LABELS } from "@/lib/config";
import { getSeason, isCategory } from "@/lib/data";
import { CATEGORIES } from "@/lib/types";

// generateStaticParams に無いカテゴリは、描画せずに 404 を返す
export const dynamicParams = false;

export function generateStaticParams() {
  return CATEGORIES.map((category) => ({ category }));
}

export async function generateMetadata({ params }: PageProps<"/[category]">): Promise<Metadata> {
  const { category } = await params;
  if (!isCategory(category)) return {};
  return { title: `${CATEGORY_LABELS[category]} 勝ち点・順位推移｜Jrank` };
}

export default async function CategoryPage({ params }: PageProps<"/[category]">) {
  const { category } = await params;
  if (!isCategory(category)) notFound();
  const data = getSeason(category);

  return (
    <>
      <CategoryTabs current={category} />
      <h1>
        {CATEGORY_LABELS[category]} {data.season.replace("-", "–")} シーズン
      </h1>
      <CategoryView data={data} />
    </>
  );
}
