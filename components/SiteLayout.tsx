"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from "react";
import { useIsNarrow } from "@/lib/media";
import { SECTION_LABELS } from "@/lib/sections";
import type { Section } from "@/lib/viewState";
import { ClubSearch } from "./ClubSearch";
import { CalendarIcon, CompareIcon, MenuIcon, ResultsIcon, SectionIcon } from "./NavIcons";

// 全画面共通のサイドバーと本文の入れ物（spec 4 章「全画面共通：サイドバー」）。
// 760px 以上は常に左に表示（開閉ボタンなし）、760px 未満は本文に重ねて出すドロワー（初期は閉じる）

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
  /** ホームページ（「日程・結果」が今いるページ） */
  homeCurrent?: boolean;
  children: ReactNode;
};

/** ホームページ「日程・結果」の名前（spec 4 章「全画面共通：サイドバー」） */
export const HOME_LABEL = "日程・結果";

/** 画面下のタブバーで、セクションの列を項目の数だけ伸ばす（「日程・結果」と同じ幅にそろえる） */
const tabCountStyle = (count: number) => ({ "--bottom-tab-count": count }) as CSSProperties;

/** ドロワーの中で Tab キーが回る先（tabIndex が -1 のタブは矢印キーで動くので外す） */
const FOCUSABLE = 'a[href]:not([tabindex="-1"]), button:not([tabindex="-1"]), input';

const NEXT_KEYS = new Set(["ArrowRight", "ArrowDown"]);
const PREV_KEYS = new Set(["ArrowLeft", "ArrowUp"]);

export function SiteLayout({ sections, results, compareCurrent = false, homeCurrent = false, children }: Props) {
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

  // ドロワーを開いたら検索窓へフォーカスを移す（狭い画面のセクションは画面下のタブバーにあり、ドロワーには無い）
  useEffect(() => {
    if (drawer) searchRef.current?.focus();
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

  // 画面下のタブバーで切り替えたとき、セクションの先頭が画面より上に隠れていればヘッダーのすぐ下まで戻す
  const selectFromBottom = (section: Section) => {
    tabs?.onChange(section);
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

  // 画面 1 のセクションのタブ。広い画面はサイドバー（縦）、狭い画面は画面下のタブバー（横）のどちらか 1 か所にだけ出す
  const renderTabs = (current: NonNullable<typeof tabs>, orientation: "vertical" | "horizontal") => (
    <div
      className={orientation === "vertical" ? "nav-group" : "bottom-tabs-list"}
      style={orientation === "horizontal" ? tabCountStyle(current.sections.length) : undefined}
      role="tablist"
      aria-label="表示する内容"
      aria-orientation={orientation}
      onKeyDown={onTabsKeyDown}
    >
      {current.sections.map((section, i) => (
        <button
          key={section}
          ref={(el) => {
            tabRefs.current[i] = el;
          }}
          id={`section-tab-${section}`}
          type="button"
          role="tab"
          className={orientation === "vertical" ? "nav-item section-tab" : "bottom-tab"}
          aria-selected={current.current === section}
          aria-controls={`section-panel-${section}`}
          tabIndex={current.current === section ? 0 : -1}
          onClick={() => (orientation === "vertical" ? current.onChange(section) : selectFromBottom(section))}
        >
          <SectionIcon section={section} />
          <span>{SECTION_LABELS[section]}</span>
        </button>
      ))}
    </div>
  );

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

          {/* カテゴリをまたいだページなので、セクションの段の上に置く（狭い画面では画面下のタブバーに出す） */}
          {narrow ? null : (
            <div className="nav-group nav-home">
              <Link href="/" className="nav-item" aria-current={homeCurrent ? "page" : undefined}>
                <CalendarIcon />
                <span>{HOME_LABEL}</span>
              </Link>
            </div>
          )}

          {narrow ? null : tabs ? (
            renderTabs(tabs, "vertical")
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
      {/* 狭い画面だけ：画面下のタブバー（spec 4 章「全画面共通：スマホでの使いやすさ」） */}
      {narrow ? (
        <nav className="bottom-tabs" aria-label="セクション">
          {/* 画面 1 ではタブの列（tablist）の外に置く */}
          <Link href="/" className="bottom-tab bottom-tab-home" aria-current={homeCurrent ? "page" : undefined}>
            <CalendarIcon />
            <span>{HOME_LABEL}</span>
          </Link>
          {tabs ? (
            renderTabs(tabs, "horizontal")
          ) : sections.kind === "links" ? (
            <ul className="bottom-tabs-list" style={tabCountStyle(sections.links.length)} aria-label="表示する内容">
              {sections.links.map(({ section, href }) => (
                <li key={section}>
                  <Link href={href} className="bottom-tab">
                    <SectionIcon section={section} />
                    <span>{SECTION_LABELS[section]}</span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : null}
        </nav>
      ) : null}
    </div>
  );
}
