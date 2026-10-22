import Link from "next/link";
import { CATEGORY_LABELS } from "@/lib/config";
import { CATEGORIES, type Category } from "@/lib/types";

export function CategoryTabs({ current }: { current: Category }) {
  return (
    <nav className="tabs" aria-label="カテゴリ">
      {CATEGORIES.map((category) => (
        <Link
          key={category}
          href={`/${category}`}
          className="tab"
          aria-current={category === current ? "page" : undefined}
        >
          {CATEGORY_LABELS[category]}
        </Link>
      ))}
    </nav>
  );
}
