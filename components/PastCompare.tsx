"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useTransition } from "react";
import {
  buildSeries,
  datasetKey,
  itemKey,
  MAX_COMPARE_ITEMS,
  seriesName,
  type CatalogEntry,
  type CompareItem,
} from "@/lib/compare";
import { CATEGORY_LABELS } from "@/lib/config";
import { pastViewQuery } from "@/lib/pastItems";
import type { PastView } from "@/lib/pastView";
import { clubPath } from "@/lib/seasons";
import { computeProgress } from "@/lib/standings";
import { URL_CHANGE } from "@/lib/urlSearch";
import type { SeasonData } from "@/lib/types";
import { CompareChart, LineSample } from "./CompareChart";
import { AddItemForm } from "./CompareView";

type Props = {
  /** このページ（今季のこのカテゴリ）のデータ */
  data: SeasonData;
  basePath: string;
  pastView: PastView;
  catalog: CatalogEntry[];
  /** URL の items から読んだ項目 */
  items: CompareItem[];
  /** 初めの項目（今季のこのカテゴリの首位） */
  initial: CompareItem;
  /** このページに無いシーズン・カテゴリのデータ（サーバーが items から読んだもの。キーは datasetKey） */
  datasets: Record<string, SeasonData>;
  /** 「比較ページで…」のリンク先（「選択中のクラブを比較」と同じ） */
  compareHref: string;
};

/**
 * 推移グラフの「過去と比較」（spec 4 章 画面 1。AC148・AC149）。
 * 項目は比較ページと同じプルダウンで足し、昇格・優勝ラインを重ねる。項目は URL の items が正
 */
export function PastCompare({ data, basePath, pastView, catalog, items, initial, datasets, compareHref }: Props) {
  const router = useRouter();
  // 過去のシーズンなど、このページに無いデータが要るので、比較ページと同じくサーバーに描き直させる。
  // 描き直しの途中に次の操作をすると前の操作を上書きするので、終わるまで押せなくする
  const [pending, startTransition] = useTransition();
  const navigate = (next: readonly CompareItem[]) =>
    startTransition(() => router.replace(`${basePath}${pastViewQuery(next, initial)}`, { scroll: false }));
  // 項目は URL の items から読む（CategoryView）。router.replace では URL の変化が知らされないので、
  // 描き直しが終わったら知らせて読み直させる（古い items のまま次の操作をしないように）
  useEffect(() => {
    if (!pending) window.dispatchEvent(new Event(URL_CHANGE));
  }, [pending]);

  const allData = useMemo(
    () => ({ ...datasets, [datasetKey(data.season, data.category)]: data }),
    [datasets, data],
  );
  const progressByDataset = useMemo(
    () => new Map(Object.entries(allData).map(([key, d]) => [key, computeProgress(d)])),
    [allData],
  );
  const series = useMemo(
    () => buildSeries(items, allData, (key) => progressByDataset.get(key) ?? []),
    [items, allData, progressByDataset],
  );
  const keys = new Set(items.map(itemKey));
  const lines = pastView.lines;

  return (
    <div className="past-compare">
      <AddItemForm
        catalog={catalog}
        initialCategory={data.category}
        canAdd={(item) => !pending && items.length < MAX_COMPARE_ITEMS && !keys.has(itemKey(item))}
        onAdd={(item) => navigate([...items, item])}
      />
      {series.length > 0 ? (
        <ul className="compare-items" aria-label="比較する項目">
          {series.map((s) => (
            <li key={s.id}>
              <LineSample color={s.club.color} dash={s.dash} />
              <Link href={clubPath(s.item.season, s.item.category, s.club.clubId)}>
                {seriesName(s)} {CATEGORY_LABELS[s.item.category]}
              </Link>
              <button
                type="button"
                className="remove"
                aria-label={`${seriesName(s)}を削除`}
                disabled={pending}
                onClick={() => navigate(items.filter((i) => itemKey(i) !== itemKey(s.item)))}
              >
                ×
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      {items.length === 0 ? (
        <p className="empty">比較するクラブを追加してください</p>
      ) : (
        <>
          {/* ラインはシーズンの最後まで引く（AC148） */}
          <CompareChart series={series} rankLines={lines} mode="points" extendToLines />
          <p className="past-view-note">
            点線は、過去のシーズン（{pastView.seasons.join("・")}）に最終{lines.map((l) => l.rank).join("・")}
            位だったクラブの、節ごとの勝ち点の平均です。
            <Link href={compareHref}>比較ページで、ほかのリーグや優勝・残留ラインとも比べる</Link>
          </p>
        </>
      )}
    </div>
  );
}
