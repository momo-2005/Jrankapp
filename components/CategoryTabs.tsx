import Link from "next/link";
import { CATEGORY_LABELS, SEASON } from "@/lib/config";
import { categoriesOf, categoryPath } from "@/lib/seasons";
import type { Category } from "@/lib/types";

/** カテゴリタブ。そのシーズンにデータのあるカテゴリだけ出す（spec 4 章 画面 1） */
export function CategoryTabs({ current, season = SEASON }: { current: Category; season?: string }) {
  return (
    <nav className="tabs" aria-label="カテゴリ">
      {categoriesOf(season).map((category) => (
        <Link
          key={category}
          href={categoryPath(season, category)}
          className="tab"
          aria-current={category === current ? "page" : undefined}
        >
          {CATEGORY_LABELS[category]}
        </Link>
      ))}
    </nav>
  );
}
