"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";
import { CATEGORY_LABELS } from "@/lib/config";
import type { CategoryPage } from "@/lib/seasons";
import type { Category } from "@/lib/types";
import { getSearch, getServerSearch, subscribeSearch } from "@/lib/urlSearch";
import { carriedQuery } from "@/lib/viewState";

/**
 * カテゴリタブ（spec 4 章 画面 1・画面 5）。そのシーズンにデータのあるカテゴリだけ出す。
 * 行き先は同じシーズンの各カテゴリの同じページ（無ければ推移グラフ。サーバーの lib/pageLinks で決める。AC138）。
 * 推移グラフのページはグラフの種類（view）、順位表のページは順位表の種類（table）を引き継ぐ
 */
export function CategoryTabs({
  current,
  links,
  page = "category",
}: {
  current: Category;
  links: readonly { category: Category; href: string; page: CategoryPage }[];
  page?: CategoryPage;
}) {
  const search = useSyncExternalStore(subscribeSearch, getSearch, getServerSearch);
  return (
    <nav className="tabs category-tabs" aria-label="カテゴリ">
      {links.map(({ category, href, page: dest }) => (
        <Link
          key={category}
          // 行き先が同じ種類のページのときだけ表示の設定を引き継ぐ（推移グラフへ戻るときは table を付けない）
          href={`${href}${dest === page ? carriedQuery(search, page) : ""}`}
          className="tab"
          aria-current={category === current ? "page" : undefined}
        >
          {CATEGORY_LABELS[category]}
        </Link>
      ))}
    </nav>
  );
}
