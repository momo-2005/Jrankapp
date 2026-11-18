import type { Metadata } from "next";
import { CompareSidebarLayout } from "@/components/CompareSidebarLayout";
import { CompareView } from "@/components/CompareView";
import { buildCatalog, loadCompare } from "@/lib/compareData";
import { compareOgPath, ogMetadata } from "@/lib/og";

export async function generateMetadata({ searchParams }: PageProps<"/compare">): Promise<Metadata> {
  return ogMetadata("比較｜TableTrace", compareOgPath(await searchParams));
}

/** 画面 4：比較ページ（spec 4 章）。クエリで項目が決まるのでリクエストごとに描画する */
export default async function ComparePage({ searchParams }: PageProps<"/compare">) {
  const { items, mode, datasets, lineRefs, rankLines } = loadCompare(await searchParams);
  return (
    <>
      <h1>比較</h1>
      {/* 画面 1 と同じサイドバーを左に置く（spec 4 章 画面 4「サイドバー」） */}
      <CompareSidebarLayout>
        <CompareView
          items={items}
          mode={mode}
          datasets={datasets}
          lineRefs={lineRefs}
          rankLines={rankLines}
          catalog={buildCatalog()}
        />
      </CompareSidebarLayout>
    </>
  );
}
