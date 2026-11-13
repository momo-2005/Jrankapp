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
  /** 出せるセクション（並び順どおり） */
  sections: readonly Section[];
  current: Section;
  onChange: (section: Section) => void;
  /** 幅が広いときにサイドバーを畳んでいるか（localStorage に覚える） */
  collapsed: boolean;
  onToggleCollapsed: () => void;
};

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
 * 画面 1 のセクションタブ（spec 4 章「画面 1：セクションタブ」）。どの幅でも左に縦に並べる。
 * 幅が広いときは本文の左のサイドバー（畳んだかどうかを覚える）、狭いときは本文に重ねて出すドロワー（初期は閉じる）
 */
export function SectionNav({ sections, current, onChange, collapsed, onToggleCollapsed }: Props) {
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
  const currentIndex = sections.indexOf(current);

  // ドロワーを開いたら、選んでいるタブへフォーカスを移す
  useEffect(() => {
    if (drawer) tabRefs.current[currentIndex]?.focus();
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
    onChange(section);
    // 選んだタブは隠れるので、フォーカスを開閉ボタンへ戻す
    if (narrow) closeDrawer(true);
  };

  // ドロワーは本文に重ねて出すので、Tab キーで背面の本文へ抜けさせない（閉じるのは Esc・タブの選択）。
  // 中でフォーカスできるのは選んでいるタブと「データを比較」だけなので、その 2 つを行き来する
  const onMenuKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== "Tab" || !drawer) return;
    event.preventDefault();
    if (document.activeElement === compareRef.current) tabRefs.current[currentIndex]?.focus();
    else compareRef.current?.focus();
  };

  const onTabsKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const step = NEXT_KEYS.has(event.key) ? 1 : PREV_KEYS.has(event.key) ? -1 : 0;
    if (step === 0) return;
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
      <div id="section-tablist" className="section-tabs" onKeyDown={onMenuKeyDown}>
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
        {/* セクションではなく比較ページへの入口なので、タブの列の外に置く */}
        <Link ref={compareRef} href="/compare" className="section-link">
          データを比較
        </Link>
      </div>
    </nav>
  );
}
