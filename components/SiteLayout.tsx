"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { useIsNarrow } from "@/lib/media";
import { SECTION_LABELS } from "@/lib/sections";
import type { Section } from "@/lib/viewState";
import { ClubSearch } from "./ClubSearch";
import { CalendarIcon, CompareIcon, CupsIcon, MenuIcon, ResultsIcon, SectionIcon, SettingsIcon } from "./NavIcons";

// 全画面共通のサイドバーと本文の入れ物（spec 4 章「全画面共通：サイドバー」）。
// 760px 以上は常に左に表示（開閉ボタンなし）、760px 未満は本文に重ねて出すドロワー（初期は閉じる。中身は同じ）。
// 狭い画面のナビゲーションはドロワー 1 つだけで、右へのスワイプでも開く（AC98）

export type SidebarSections =
  /** 画面 1：セクションを切り替えるタブ */
  | { kind: "tabs"; sections: readonly Section[]; current: Section; onChange: (section: Section) => void }
  /** 画面 3・4・5：画面 1 の各セクションへのリンク（タブではない） */
  | { kind: "links"; links: readonly { section: Section; href: string }[] };

type Props = {
  sections: SidebarSections;
  /** 「対戦表」のリンク先（画面 5）。current は画面 5 にいるとき */
  results: { href: string; current?: boolean };
  /** 画面 4（「データを比較」が今いるページ） */
  compareCurrent?: boolean;
  /** 画面 6（「カップ戦」が今いるページ） */
  cupsCurrent?: boolean;
  /** ホームページ（「日程・結果」が今いるページ） */
  homeCurrent?: boolean;
  /** 設定ページ（「設定」が今いるページ） */
  settingsCurrent?: boolean;
  children: ReactNode;
};

/** ホームページ「日程・結果」の名前（spec 4 章「全画面共通：サイドバー」） */
export const HOME_LABEL = "日程・結果";

/** スワイプとみなす横の移動の最小（px）。横の移動が縦の移動の 2 倍以上のときだけ */
export const SWIPE_MIN_PX = 64;

/** 画面の左端からこの幅（px）以内で触れ始めた動きは、ブラウザの「戻る」に任せて扱わない（AC101） */
export const SWIPE_EDGE_PX = 24;

/**
 * ここで触れ始めた動きは、その場所の操作を優先してスワイプとして扱わない。
 * グラフは指のスワイプに反応しない（spec「グラフのタッチ操作」）ので入れない（AC104）
 */
const SWIPE_IGNORE = "input, select, textarea";

/**
 * 横にスクロールできる要素（順位表・対戦表など）の中で、まだ左へ戻せるか。
 * いちばん左まで戻っているなら、右へのスワイプで表は動かないのでドロワーを開く（AC104）
 */
function inHorizontalScroller(el: Element | null): boolean {
  // ドロワーの中身は横にはスクロールしないので、ドロワーより外側は見ない（左スワイプで閉じられるように）
  for (let node = el; node && node !== document.body && !node.matches(".site-sidebar-menu"); node = node.parentElement) {
    const overflowX = window.getComputedStyle(node).overflowX;
    if ((overflowX === "auto" || overflowX === "scroll") && node.scrollWidth > node.clientWidth && node.scrollLeft > 0) return true;
  }
  return false;
}

function swipeIgnored(target: EventTarget | null): boolean {
  if (document.querySelector('.home-calendar[data-open="true"]')) return true;
  if (!(target instanceof Element)) return false;
  return target.closest(SWIPE_IGNORE) !== null || inHorizontalScroller(target);
}

/** ドロワーの中で Tab キーが回る先（tabIndex が -1 のタブは矢印キーで動くので外す） */
const FOCUSABLE = 'a[href]:not([tabindex="-1"]), button:not([tabindex="-1"]), input';

const NEXT_KEYS = new Set(["ArrowRight", "ArrowDown"]);
const PREV_KEYS = new Set(["ArrowLeft", "ArrowUp"]);

export function SiteLayout({
  sections,
  results,
  compareCurrent = false,
  cupsCurrent = false,
  homeCurrent = false,
  settingsCurrent = false,
  children,
}: Props) {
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
  const menuRef = useRef<HTMLDivElement>(null);
  const tabs = sections.kind === "tabs" ? sections : null;
  const currentIndex = tabs ? tabs.sections.indexOf(tabs.current) : -1;

  // ドロワーを開いたらドロワーそのものへフォーカスを移す（検索窓へ移すと、スマホではキーボードが出てドロワーが隠れる）
  useEffect(() => {
    if (drawer) menuRef.current?.focus();
  }, [drawer]);

  // 狭い画面だけ：右へのスワイプで開き、左へのスワイプで閉じる（モバイル版の X と同じ操作）
  useEffect(() => {
    if (!narrow) return;
    let start: { x: number; y: number } | null = null;
    const onStart = (event: TouchEvent) => {
      start =
        event.touches.length === 1 && event.touches[0].clientX > SWIPE_EDGE_PX && !swipeIgnored(event.target)
          ? { x: event.touches[0].clientX, y: event.touches[0].clientY }
          : null;
    };
    const onMove = (event: TouchEvent) => {
      if (event.touches.length > 1) start = null;
    };
    const onEnd = (event: TouchEvent) => {
      const touch = event.changedTouches[0];
      if (!start || !touch) return;
      const dx = touch.clientX - start.x;
      const dy = touch.clientY - start.y;
      start = null;
      if (Math.abs(dx) < SWIPE_MIN_PX || Math.abs(dx) < 2 * Math.abs(dy)) return;
      setDrawerOpen(dx > 0);
      // ドロワーの中にフォーカスがあるまま閉じたら、開くボタンへ戻す（フォーカスを見失わないように）
      if (dx < 0 && menuRef.current?.contains(document.activeElement)) toggleRef.current?.focus();
    };
    const onCancel = () => {
      start = null;
    };
    // キャプチャ段階で受ける：グラフはタッチを外枠で止める（lib/touch の IGNORE_TOUCH）ので、
    // 泡立ち段階ではグラフの上のスワイプが届かない（AC104 のレビュー指摘）
    const options = { capture: true, passive: true } as const;
    document.addEventListener("touchstart", onStart, options);
    document.addEventListener("touchmove", onMove, options);
    document.addEventListener("touchend", onEnd, options);
    document.addEventListener("touchcancel", onCancel, options);
    return () => {
      document.removeEventListener("touchstart", onStart, options);
      document.removeEventListener("touchmove", onMove, options);
      document.removeEventListener("touchend", onEnd, options);
      document.removeEventListener("touchcancel", onCancel, options);
    };
  }, [narrow]);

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

  // タブを押して選んだとき：狭い画面ではドロワーを閉じ、セクションの先頭が画面より上に隠れていればヘッダーのすぐ下まで戻す
  const selectTab = (section: Section) => {
    tabs?.onChange(section);
    if (!narrow) return;
    closeDrawer(true);
    requestAnimationFrame(() => {
      const panel = document.getElementById(`section-panel-${section}`);
      if (!panel) return;
      const headerBottom = document.querySelector(".site-header")?.getBoundingClientRect().bottom ?? 0;
      const top = panel.getBoundingClientRect().top;
      if (top < headerBottom) window.scrollTo({ top: window.scrollY + top - headerBottom });
    });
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
        <div
          ref={menuRef}
          id="site-sidebar-menu"
          className="site-sidebar-menu"
          tabIndex={drawer ? -1 : undefined}
          onKeyDown={onMenuKeyDown}
        >
          <ClubSearch onNavigate={onLinkClick} />

          {/* カテゴリをまたいだページなので、セクションの段の上に置く */}
          <div className="nav-group nav-home">
            <Link href="/" className="nav-item" aria-current={homeCurrent ? "page" : undefined} onClick={onLinkClick}>
              <CalendarIcon />
              <span>{HOME_LABEL}</span>
            </Link>
          </div>

          {/* 画面 1 のセクションのタブ（広い画面はサイドバー、狭い画面はドロワーの中。同じもの） */}
          {tabs ? (
            <div className="nav-group" role="tablist" aria-label="表示する内容" aria-orientation="vertical" onKeyDown={onTabsKeyDown}>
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
                  onClick={() => selectTab(section)}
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

          {/* セクションではなく対戦表・比較ページへの入口なので、タブの列の外に置く */}
          <div className="nav-group">
            <Link
              href={results.href}
              className="nav-item"
              aria-current={results.current ? "page" : undefined}
              onClick={onLinkClick}
            >
              <ResultsIcon />
              <span>対戦表</span>
            </Link>
            <Link
              href="/cups/emperors"
              className="nav-item"
              aria-current={cupsCurrent ? "page" : undefined}
              onClick={onLinkClick}
            >
              <CupsIcon />
              <span>カップ戦</span>
            </Link>
            <Link
              href="/compare"
              className="nav-item section-link"
              aria-current={compareCurrent ? "page" : undefined}
              onClick={onLinkClick}
            >
              <CompareIcon />
              <span>データを比較</span>
            </Link>
            <Link
              href="/settings"
              className="nav-item"
              aria-current={settingsCurrent ? "page" : undefined}
              onClick={onLinkClick}
            >
              <SettingsIcon />
              <span>設定</span>
            </Link>
          </div>
        </div>
      </nav>
      <div className="site-content">{children}</div>
    </div>
  );
}
