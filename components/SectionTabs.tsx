import Link from "next/link";
import type { CategoryPage } from "@/lib/seasons";
import { COMPARE_TAB, sectionTabs } from "@/lib/sections";
import type { SeasonData } from "@/lib/types";

/**
 * セクションタブ（spec 4 章「画面 1：セクションのページ」）。カテゴリタブのすぐ下に、
 * そのシーズン・カテゴリに置くページへのリンクを横に並べる。広い画面・狭い画面とも同じ場所に出す。
 * 最後に比較ページへの入口「データを比較」（760px 未満は「比較」）を足す（AC176）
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
      <Link href={COMPARE_TAB.href} className="tab" data-short={COMPARE_TAB.shortLabel}>
        <span className="tab-label">{COMPARE_TAB.label}</span>
      </Link>
    </nav>
  );
}
