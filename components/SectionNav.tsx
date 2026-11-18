"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { useIsNarrow } from "@/lib/media";
import type { Section } from "@/lib/viewState";

export const SECTION_LABELS: Record<Section, string> = {
  chart: "推移グラフ",
  standings: "順位表",
  results: "試合結果",
  next: "次節",
  scatter: "攻撃と守備",
};

type Props = {
  /** 幅が広いときにサイドバーを畳んでいるか（localStorage に覚える） */
  collapsed: boolean;
  onToggleCollapsed: () => void;
} & (
  | {
      /** 画面 1：セクションを切り替えるタブ。出せるセクション（並び順どおり） */
      sections: readonly Section[];
      current: Section;
      onChange: (section: Section) => void;
      links?: undefined;
    }
  | {
      /** 画面 4：画面 1 の各セクションへのリンク（タブではない）。「データを比較」が今いるページになる */
      links: readonly { section: Section; href: string }[];
      sections?: undefined;
      current?: undefined;
      onChange?: undefined;
    }
);

/** ドロワーの中で Tab キーが回る先（tabIndex が -1 のタブは矢印キーで動くので外す） */
const FOCUSABLE = 'a[href], button:not([tabindex="-1"])';

const NEXT_KEYS = new Set(["ArrowRight", "ArrowDown"]);
const PREV_KEYS = new Set(["ArrowLeft", "ArrowUp"]);

/** サイドバーの形のアイコン（枠と、左の列の線） */
function SidebarIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" fill="none" aria-hidden focusable="false">
      <rect x="1.5" y="2.5" width="15" height="13" rx="1.5" stroke="currentColor" strokeWidth="1.5" />
      <line x1="6.5" y1="2.5" x2="6.5" y2="15.5" stroke="currentColor" strokeWidth="1.5" />
    </svg>
  );
}

/**
 * 画面 1 のセクションタブ（spec 4 章「画面 1：セクションタブ」）と、画面 4 の同じ形のサイドバー。どの幅でも左に縦に並べる。
 * 幅が広いときは本文の左のサイドバー（畳んだかどうかを覚える）、狭いときは本文に重ねて出すドロワー（初期は閉じる）
 */
export function SectionNav(props: Props) {
  const { sections = [], current, onChange, links, collapsed, onToggleCollapsed } = props;
  const narrow = useIsNarrow();
  const [drawerOpen, setDrawerOpen] = useState(false);
  // 広い画面へ切り替わったらドロワーは閉じておく（狭い画面に戻ったときに勝手に開かないように）
  const [prevNarrow, setPrevNarrow] = useState(narrow);
  if (prevNarrow !== narrow) {
    setPrevNarrow(narrow);
    if (!narrow) setDrawerOpen(false);
  }
  const drawer = narrow && drawerOpen;
  const open = narrow ? drawerOpen : !collapsed;
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const compareRef = useRef<HTMLAnchorElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const currentIndex = current === undefined ? -1 : sections.indexOf(current);

  // ドロワーを開いたら、選んでいるもの（画面 1 はタブ、画面 4 は「データを比較」）へフォーカスを移す
  useEffect(() => {
    if (!drawer) return;
    if (links) compareRef.current?.focus();
    else tabRefs.current[currentIndex]?.focus();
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
    onChange?.(section);
    // 選んだタブは隠れるので、フォーカスを開閉ボタンへ戻す
    if (narrow) closeDrawer(true);
  };

  // ドロワーは本文に重ねて出すので、Tab キーで背面の本文へ抜けさせない（閉じるのは Esc・タブの選択）。
  // ドロワーの中のフォーカスできるもの（画面 1 は選んでいるタブと「データを比較」、画面 4 はリンク）を順に回る
  const onMenuKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== "Tab" || !drawer || !menuRef.current) return;
    event.preventDefault();
    const items = [...menuRef.current.querySelectorAll<HTMLElement>(FOCUSABLE)];
    if (items.length === 0) return;
    const index = items.indexOf(document.activeElement as HTMLElement);
    const step = event.shiftKey ? -1 : 1;
    // 外にあるときは、Tab なら先頭・Shift+Tab なら最後へ
    const next = index === -1 ? (step === 1 ? 0 : items.length - 1) : (index + step + items.length) % items.length;
    items[next].focus();
  };

  const onTabsKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const step = NEXT_KEYS.has(event.key) ? 1 : PREV_KEYS.has(event.key) ? -1 : 0;
    if (step === 0 || !onChange) return;
    event.preventDefault();
    const next = (currentIndex + step + sections.length) % sections.length;
    // 矢印キーは選ぶだけで、ドロワーは閉じない（続けて動かせるように）
    onChange(sections[next]);
    tabRefs.current[next]?.focus();
  };

  const label = open ? "メニューを隠す" : "メニューを表示";

  return (
    // data-drawer は狭い画面のドロワー用。サーバーの描画（広い画面として描く）でも false なので、
    // 狭い画面で読み込んだ直後にドロワーが一瞬開いて見えることはない
    <nav className="section-nav" aria-label="画面の内容" data-open={open} data-drawer={drawer}>
      <button
        ref={toggleRef}
        type="button"
        className="section-nav-toggle"
        aria-expanded={open}
        aria-controls="section-tablist"
        title={label}
        onClick={() => (narrow ? setDrawerOpen(!drawerOpen) : onToggleCollapsed())}
      >
        <SidebarIcon />
        <span className="visually-hidden">{label}</span>
      </button>
      {drawer ? (
        // ドロワーの外を押したら閉じる（読み上げでは Esc・タブの選択で閉じられる）
        <div className="section-backdrop" aria-hidden onClick={() => closeDrawer(false)} />
      ) : null}
      <div ref={menuRef} id="section-tablist" className="section-tabs" onKeyDown={onMenuKeyDown}>
        {links ? (
          // 画面 4：画面 1 の各セクションへ移るリンク。ここではセクションを切り替えないのでタブにはしない
          <ul className="section-tablist" role="list" aria-label="表示する内容">
            {links.map(({ section, href }) => (
              <li key={section}>
                <Link href={href} className="section-tab">
                  {SECTION_LABELS[section]}
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <div
            className="section-tablist"
            role="tablist"
            aria-label="表示する内容"
            aria-orientation="vertical"
            onKeyDown={onTabsKeyDown}
          >
            {sections.map((section, i) => (
              <button
                key={section}
                ref={(el) => {
                  tabRefs.current[i] = el;
                }}
                id={`section-tab-${section}`}
                type="button"
                role="tab"
                className="section-tab"
                aria-selected={current === section}
                aria-controls={`section-panel-${section}`}
                tabIndex={current === section ? 0 : -1}
                onClick={() => select(section)}
              >
                {SECTION_LABELS[section]}
              </button>
            ))}
          </div>
        )}
        {/* セクションではなく比較ページへの入口なので、タブの列の外に置く */}
        <Link
          ref={compareRef}
          href="/compare"
          className="section-link"
          aria-current={links ? "page" : undefined}
        >
          データを比較
        </Link>
      </div>
    </nav>
  );
}
