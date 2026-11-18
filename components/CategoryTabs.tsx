import Link from "next/link";
import { CATEGORY_LABELS, SEASON } from "@/lib/config";
import { categoriesOf, pagePath, type CategoryPage } from "@/lib/seasons";
import type { Category } from "@/lib/types";

/** カテゴリタブ。そのシーズンにデータのあるカテゴリだけ出す（spec 4 章 画面 1・画面 5） */
export function CategoryTabs({
  current,
  season = SEASON,
  page = "category",
}: {
  current: Category;
  season?: string;
  page?: CategoryPage;
}) {
  return (
    <nav className="tabs" aria-label="カテゴリ">
      {categoriesOf(season).map((category) => (
        <Link
          key={category}
          href={pagePath(page, season, category)}
          className="tab"
          aria-current={category === current ? "page" : undefined}
        >
          {CATEGORY_LABELS[category]}
        </Link>
      ))}
    </nav>
  );
}
