import type { Metadata } from "next";
import { CompareView } from "@/components/CompareView";
import { buildCatalog, buildExamples, loadCompare } from "@/lib/compareData";
import { compareOgPath, ogMetadata } from "@/lib/og";

export async function generateMetadata({ searchParams }: PageProps<"/compare">): Promise<Metadata> {
  return ogMetadata("比較｜Jrank", compareOgPath(await searchParams));
}

/** 画面 4：比較ページ（spec 4 章）。クエリで項目が決まるのでリクエストごとに描画する */
export default async function ComparePage({ searchParams }: PageProps<"/compare">) {
  const { items, mode, datasets, lineRefs, rankLines } = loadCompare(await searchParams);
  return (
    <>
      <h1>比較</h1>
      <CompareView
        items={items}
        mode={mode}
        datasets={datasets}
        lineRefs={lineRefs}
        rankLines={rankLines}
        catalog={buildCatalog()}
        examples={buildExamples()}
      />
    </>
  );
}
