import Link from "next/link";
import type { CategoryPage } from "@/lib/seasons";
import { sectionTabs } from "@/lib/sections";
import type { SeasonData } from "@/lib/types";

/**
 * セクションタブ（spec 4 章「画面 1：セクションのページ」）。カテゴリタブのすぐ下に、
 * そのシーズン・カテゴリに置くページへのリンクを横に並べる。広い画面・狭い画面とも同じ場所に出す
 */
export function SectionTabs({ data, current }: { data: SeasonData; current: CategoryPage }) {
  return (
    <nav className="tabs section-tabs" aria-label="表示する内容">
      {sectionTabs(data, current).map((tab) => (
        // 760px 未満では長い文字を隠し、::after で data-short の短い文字を出す（AC163）
        <Link
          key={tab.page}
          href={tab.href}
          className="tab"
          data-short={tab.shortLabel}
          aria-current={tab.current ? "page" : undefined}
        >
          <span className="tab-label">{tab.label}</span>
        </Link>
      ))}
    </nav>
  );
}
