"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { CATEGORY_LABELS } from "@/lib/config";
import { useIsNarrow } from "@/lib/media";
import { SECTION_LABELS } from "@/lib/sections";
import { CATEGORIES, type Category } from "@/lib/types";
import type { Section } from "@/lib/viewState";
import { ClubSearch } from "./ClubSearch";
import { CategoryIcon, CompareIcon, MenuIcon, SectionIcon } from "./NavIcons";

// 全画面共通のサイドバーと本文の入れ物（spec 4 章「全画面共通：サイドバー」）。
// 760px 以上は常に左に表示（開閉ボタンなし）、760px 未満は本文に重ねて出すドロワー（初期は閉じる）

export type SidebarSections =
  /** 画面 1：セクションを切り替えるタブ */
  | { kind: "tabs"; sections: readonly Section[]; current: Section; onChange: (section: Section) => void }
  /** 画面 3・4・5：画面 1 の各セクションへのリンク（タブではない） */
  | { kind: "links"; links: readonly { section: Section; href: string }[] };

type Props = {
  sections: SidebarSections;
  /** 「J1」「J2」「J3」のうち aria-current="page" を付けるもの（現行シーズンの画面 1・3・5）。無ければ null */
  currentCategory?: Category | null;
  /** 画面 4（「データを比較」が今いるページ） */
  compareCurrent?: boolean;
  children: ReactNode;
};

/** ドロワーの中で Tab キーが回る先（tabIndex が -1 のタブは矢印キーで動くので外す） */
const FOCUSABLE = 'a[href]:not([tabindex="-1"]), button:not([tabindex="-1"]), input';

const NEXT_KEYS = new Set(["ArrowRight", "ArrowDown"]);
const PREV_KEYS = new Set(["ArrowLeft", "ArrowUp"]);

export function SiteLayout({ sections, currentCategory = null, compareCurrent = false, children }: Props) {
  const narrow = useIsNarrow();
  const [drawerOpen, setDrawerOpen] = useState(false);
  // 広い画面へ切り替わったらドロワーは閉じておく（狭い画面に戻ったときに勝手に開かないように）
  const [prevNarrow, setPrevNarrow] = useState(narrow);
  if (prevNarrow !== narrow) {
    setPrevNarrow(narrow);
    if (!narrow) setDrawerOpen(false);
  }
  const drawer = narrow && drawerOpen;
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const tabs = sections.kind === "tabs" ? sections : null;
  const currentIndex = tabs ? tabs.sections.indexOf(tabs.current) : -1;

  // ドロワーを開いたら、画面 1 は選んでいるタブ、ほかの画面は検索窓へフォーカスを移す
  useEffect(() => {
    if (!drawer) return;
    if (tabs) tabRefs.current[currentIndex]?.focus();
    else searchRef.current?.focus();
    // 開いた瞬間だけ。開いたままタブを切り替えたときは、キー操作の側でフォーカスを動かす
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [drawer]);

  // 開いている間は、フォーカスがどこにあっても Esc で閉じてボタンへ戻す
  useEffect(() => {
    if (!drawer) return;
    const onKey = (event: globalThis.KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      setDrawerOpen(false);
      toggleRef.current?.focus();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [drawer]);

  const closeDrawer = (focusToggle: boolean) => {
    setDrawerOpen(false);
    if (focusToggle) toggleRef.current?.focus();
  };

  const select = (section: Section) => {
    tabs?.onChange(section);
    // 選んだタブは隠れるので、フォーカスを開閉ボタンへ戻す
    if (narrow) closeDrawer(true);
  };

  // ドロワーは本文に重ねて出すので、Tab キーで背面の本文へ抜けさせない
  const onMenuKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== "Tab" || !drawer || !menuRef.current) return;
    event.preventDefault();
    const items = [...menuRef.current.querySelectorAll<HTMLElement>(FOCUSABLE)];
    if (items.length === 0) return;
    const index = items.indexOf(document.activeElement as HTMLElement);
    const step = event.shiftKey ? -1 : 1;
    const next = index === -1 ? (step === 1 ? 0 : items.length - 1) : (index + step + items.length) % items.length;
    items[next].focus();
  };

  const onTabsKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const step = NEXT_KEYS.has(event.key) ? 1 : PREV_KEYS.has(event.key) ? -1 : 0;
    if (step === 0 || !tabs) return;
    event.preventDefault();
    const next = (currentIndex + step + tabs.sections.length) % tabs.sections.length;
    // 矢印キーは選ぶだけで、ドロワーは閉じない（続けて動かせるように）
    tabs.onChange(tabs.sections[next]);
    tabRefs.current[next]?.focus();
  };

  // リンクで移るときはドロワーを閉じる
  const onLinkClick = () => {
    if (narrow) setDrawerOpen(false);
  };

  const label = drawerOpen ? "メニューを隠す" : "メニューを表示";

  return (
    <div className="site-layout">
      {/* data-drawer は狭い画面のドロワー用。サーバーの描画（広い画面として描く）でも false なので、
          狭い画面で読み込んだ直後にドロワーが一瞬開いて見えることはない */}
      <nav className="site-sidebar" aria-label="サイトのメニュー" data-drawer={drawer}>
        {narrow ? (
          <button
            ref={toggleRef}
            type="button"
            className="site-sidebar-toggle"
            aria-expanded={drawerOpen}
            aria-controls="site-sidebar-menu"
            title={label}
            onClick={() => setDrawerOpen(!drawerOpen)}
          >
            <MenuIcon />
            <span className="visually-hidden">{label}</span>
          </button>
        ) : null}
        {drawer ? <div className="site-sidebar-backdrop" aria-hidden onClick={() => closeDrawer(false)} /> : null}
        <div ref={menuRef} id="site-sidebar-menu" className="site-sidebar-menu" onKeyDown={onMenuKeyDown}>
          <ClubSearch ref={searchRef} onNavigate={onLinkClick} />

          <ul className="nav-group" aria-label="カテゴリ">
            {CATEGORIES.map((category) => (
              <li key={category}>
                <Link
                  href={`/${category}`}
                  className="nav-item"
                  aria-current={currentCategory === category ? "page" : undefined}
                  onClick={onLinkClick}
                >
                  <CategoryIcon category={category} />
                  <span>{CATEGORY_LABELS[category]}</span>
                </Link>
              </li>
            ))}
          </ul>

          {tabs ? (
            <div
              className="nav-group"
              role="tablist"
              aria-label="表示する内容"
              aria-orientation="vertical"
              onKeyDown={onTabsKeyDown}
            >
              {tabs.sections.map((section, i) => (
                <button
                  key={section}
                  ref={(el) => {
                    tabRefs.current[i] = el;
                  }}
                  id={`section-tab-${section}`}
                  type="button"
                  role="tab"
                  className="nav-item section-tab"
                  aria-selected={tabs.current === section}
                  aria-controls={`section-panel-${section}`}
                  tabIndex={tabs.current === section ? 0 : -1}
                  onClick={() => select(section)}
                >
                  <SectionIcon section={section} />
                  <span>{SECTION_LABELS[section]}</span>
                </button>
              ))}
            </div>
          ) : sections.kind === "links" ? (
            // 画面 3・4・5：画面 1 の各セクションへ移るリンク。ここではセクションを切り替えないのでタブにはしない
            <ul className="nav-group" aria-label="表示する内容">
              {sections.links.map(({ section, href }) => (
                <li key={section}>
                  <Link href={href} className="nav-item section-tab" onClick={onLinkClick}>
                    <SectionIcon section={section} />
                    <span>{SECTION_LABELS[section]}</span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : null}

          {/* セクションではなく比較ページへの入口なので、タブの列の外に置く */}
          <div className="nav-group">
            <Link
              href="/compare"
              className="nav-item section-link"
              aria-current={compareCurrent ? "page" : undefined}
              onClick={onLinkClick}
            >
              <CompareIcon />
              <span>データを比較</span>
            </Link>
          </div>
        </div>
      </nav>
      <div className="site-content">{children}</div>
    </div>
  );
}
