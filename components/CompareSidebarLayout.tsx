"use client";

import { useMemo, useSyncExternalStore, type ReactNode } from "react";
import { DEFAULT_LAST_CATEGORY, readLastCategory, sectionHref } from "@/lib/lastCategory";
import { resultsPath } from "@/lib/seasons";
import { SiteLayout } from "./SiteLayout";

const noSubscribe = () => () => {};

/**
 * 画面 4・画面 6・/cups・ホームページ・設定ページのサイドバーと本文の入れ物（spec 4 章 画面 4「サイドバー」・「全画面共通：サイドバー」）。
 * セクション名は最後に開いた画面 1 の各セクションへのリンクにする。画面 4 では「データを比較」を今いるページにする
 */
export function CompareSidebarLayout({
  children,
  compareCurrent = true,
  homeCurrent = false,
  settingsCurrent = false,
  cupsCurrent = false,
}: {
  children: ReactNode;
  /** 「データを比較」を今いるページにするか（ホームページでは false） */
  compareCurrent?: boolean;
  /** 「日程・結果」を今いるページにするか（ホームページでは true） */
  homeCurrent?: boolean;
  /** 「設定」を今いるページにするか（設定ページでは true） */
  settingsCurrent?: boolean;
  /** 「カップ戦」を今いるページにするか（/cups と画面 6 では true） */
  cupsCurrent?: boolean;
}) {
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
    <SiteLayout sections={{ kind: "links", links }} results={{ href: resultsHref }} compareCurrent={compareCurrent} cupsCurrent={cupsCurrent} homeCurrent={homeCurrent} settingsCurrent={settingsCurrent}>
      {children}
    </SiteLayout>
  );
}
