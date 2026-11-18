"use client";

import { useMemo, useSyncExternalStore, type ReactNode } from "react";
import { DEFAULT_LAST_CATEGORY, readLastCategory, sectionHref } from "@/lib/lastCategory";
import { useSidebarCollapsed } from "@/lib/sidebar";
import { SectionNav } from "./SectionNav";

const noSubscribe = () => () => {};

/**
 * 画面 4 のサイドバーと本文の入れ物（spec 4 章 画面 4「サイドバー」）。
 * 画面 1 と同じ開閉・ドロワーで、セクション名は最後に開いた画面 1 の各セクションへのリンクにする
 */
export function CompareSidebarLayout({ children }: { children: ReactNode }) {
  const { collapsed, toggle } = useSidebarCollapsed();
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
  const links = useMemo(() => {
    const { last, query } = JSON.parse(stored) as ReturnType<typeof readLastCategory>;
    return last.sections.map((section) => ({ section, href: sectionHref(last, query, section) }));
  }, [stored]);

  return (
    <div className="section-layout" data-collapsed={collapsed}>
      <SectionNav links={links} collapsed={collapsed} onToggleCollapsed={toggle} />
      <div className="section-panels">{children}</div>
    </div>
  );
}

