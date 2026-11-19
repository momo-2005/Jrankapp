"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";
import { CATEGORY_LABELS, SEASON } from "@/lib/config";
import { categoriesOf, pagePath, type CategoryPage } from "@/lib/seasons";
import type { Category } from "@/lib/types";
import { getSearch, getServerSearch, subscribeSearch } from "@/lib/urlSearch";
import { carriedQuery } from "@/lib/viewState";

/**
 * カテゴリタブ。そのシーズンにデータのあるカテゴリだけ出す（spec 4 章 画面 1・画面 5）。
 * 画面 1 では、今の表示の設定（section・view・table）をリンク先に引き継ぐ
 */
export function CategoryTabs({
  current,
  season = SEASON,
  page = "category",
}: {
  current: Category;
  season?: string;
  page?: CategoryPage;
}) {
  const search = useSyncExternalStore(subscribeSearch, getSearch, getServerSearch);
  const query = page === "category" ? carriedQuery(search) : "";
  return (
    <nav className="tabs" aria-label="カテゴリ">
      {categoriesOf(season).map((category) => (
        <Link
          key={category}
          href={`${pagePath(page, season, category)}${query}`}
          className="tab"
          aria-current={category === current ? "page" : undefined}
        >
          {CATEGORY_LABELS[category]}
        </Link>
      ))}
    </nav>
  );
}
