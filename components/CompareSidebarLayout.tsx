"use client";

import { useMemo, useSyncExternalStore, type ReactNode } from "react";
import { DEFAULT_LAST_CATEGORY, readLastCategory, sectionHref } from "@/lib/lastCategory";
import { resultsPath } from "@/lib/seasons";
import { SiteLayout } from "./SiteLayout";

const noSubscribe = () => () => {};

/**
 * 画面 4 のサイドバーと本文の入れ物（spec 4 章 画面 4「サイドバー」・「全画面共通：サイドバー」）。
 * セクション名は最後に開いた画面 1 の各セクションへのリンクにし、「データを比較」を今いるページにする
 */
export function CompareSidebarLayout({ children }: { children: ReactNode }) {
  // useSyncExternalStore は同じ値なら描き直さないので、比べやすい文字列で受け取る。
  // サーバーでは sessionStorage が読めないので、覚えていないときの土台（現行シーズンの J1）で描く
  const stored = useSyncExternalStore(
    noSubscribe,
    () => {
      const { last, query } = readLastCategory();
      return JSON.stringify({ last, query });
    },
    () => JSON.stringify({ last: DEFAULT_LAST_CATEGORY, query: "" }),
  );
  const { links, resultsHref } = useMemo(() => {
    const { last, query } = JSON.parse(stored) as ReturnType<typeof readLastCategory>;
    return {
      links: last.sections.map((section) => ({ section, href: sectionHref(last, query, section) })),
      resultsHref: resultsPath(last.season, last.category),
    };
  }, [stored]);

  return (
    <SiteLayout sections={{ kind: "links", links }} results={{ href: resultsHref }} compareCurrent>
      {children}
    </SiteLayout>
  );
}
