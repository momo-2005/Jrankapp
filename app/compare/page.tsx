import type { Metadata } from "next";
import { CompareSidebarLayout } from "@/components/CompareSidebarLayout";
import { CompareView } from "@/components/CompareView";
import { buildCatalog, loadCompare } from "@/lib/compareData";
import { compareOgPath, ogMetadata } from "@/lib/og";
import { COMPARE_DESCRIPTION } from "@/lib/pageDescriptions";
import { canonicalMetadata } from "@/lib/canonical";

export async function generateMetadata({ searchParams }: PageProps<"/compare">): Promise<Metadata> {
  return { ...ogMetadata("比較｜TableTrace", compareOgPath(await searchParams), COMPARE_DESCRIPTION), ...canonicalMetadata("/compare") };
}

/** 画面 4：比較ページ（spec 4 章）。クエリで項目が決まるのでリクエストごとに描画する */
export default async function ComparePage({ searchParams }: PageProps<"/compare">) {
  const { items, mode, datasets, lineRefs, rankLines } = loadCompare(await searchParams);
  return (
    // 全画面共通のサイドバーを左に置き、見出しから下を右に出す（spec 4 章「全画面共通：サイドバー」）
    <CompareSidebarLayout>
      <h1>比較</h1>
      <CompareView
        items={items}
        mode={mode}
        datasets={datasets}
        lineRefs={lineRefs}
        rankLines={rankLines}
        catalog={buildCatalog()}
      />
    </CompareSidebarLayout>
  );
}
