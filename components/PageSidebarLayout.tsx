"use client";

import { useMemo, useSyncExternalStore, type ReactNode } from "react";
import { sectionHref } from "@/lib/lastCategory";
import { resultsPath } from "@/lib/seasons";
import type { Category } from "@/lib/types";
import { isStoredQuery, lastQueryKey, type Section } from "@/lib/viewState";
import { SiteLayout } from "./SiteLayout";

const noSubscribe = () => () => {};

function readLastQuery(category: Category, season: string): string {
  try {
    const stored = window.sessionStorage.getItem(lastQueryKey(category, season)) ?? "";
    return isStoredQuery(stored) ? stored : "";
  } catch {
    return "";
  }
}

type Props = {
  season: string;
  category: Category;
  /** そのシーズン・カテゴリで出せるセクション（lib/sections の availableSections。サーバー側で決める） */
  sections: readonly Section[];
  /** 画面 5（「対戦表」が今いるページ） */
  resultsCurrent?: boolean;
  children: ReactNode;
};

/**
 * 画面 3・5 のサイドバーと本文（spec 4 章「全画面共通：サイドバー」）。
 * セクションは、そのページのシーズン・カテゴリの画面 1 へのリンク（最後に開いた画面 1 のクエリを土台にする）
 */
export function PageSidebarLayout({ season, category, sections, resultsCurrent = false, children }: Props) {
  // サーバーでは sessionStorage が読めないので、クエリなしで描く
  const query = useSyncExternalStore(
    noSubscribe,
    () => readLastQuery(category, season),
    () => "",
  );
  const links = useMemo(
    () => sections.map((section) => ({ section, href: sectionHref({ season, category, sections: [...sections] }, query, section) })),
    [season, category, sections, query],
  );
  return (
    <SiteLayout sections={{ kind: "links", links }} results={{ href: resultsPath(season, category), current: resultsCurrent }}>
      {children}
    </SiteLayout>
  );
}
