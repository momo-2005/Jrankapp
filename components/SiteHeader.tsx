"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { useIsNavNarrow } from "@/lib/media";
import { NAV_ITEMS, navCurrent, SETTINGS_ITEM } from "@/lib/siteNav";
import { ClubSearch } from "./ClubSearch";
import { MenuIcon, SettingsIcon } from "./NavIcons";
import { SiteIcon } from "./SiteIcon";

// 全画面共通のヘッダーとナビゲーション（spec 4 章「全画面共通：ヘッダーのナビゲーション」。AC133・AC134）。
// 960px 以上はヘッダーに横に並べ、960px 未満は左端のボタンから開くドロワーにまとめる。スワイプでは開閉しない

/** ドロワーの中で Tab キーが回る先（検索の候補のリンクは tabIndex が -1 で、↓↑ で選ぶので外す） */
const FOCUSABLE = 'a[href]:not([tabindex="-1"]), button:not([tabindex="-1"]), input';

export function SiteHeader() {
  const pathname = usePathname() ?? "";
  const narrow = useIsNavNarrow();
  const [open, setOpen] = useState(false);
  // 広い画面へ切り替わったらドロワーは閉じておく（狭い画面に戻ったときに勝手に開かないように）
  const [prevNarrow, setPrevNarrow] = useState(narrow);
  if (prevNarrow !== narrow) {
    setPrevNarrow(narrow);
    if (!narrow) setOpen(false);
  }
  // ページが変わったら閉じる（ブラウザの「戻る」など、ドロワーの項目を押さずに移ったときも）
  const [prevPathname, setPrevPathname] = useState(pathname);
  if (prevPathname !== pathname) {
    setPrevPathname(pathname);
    setOpen(false);
  }
  const drawer = narrow && open;
  const toggleRef = useRef<HTMLButtonElement>(null);
  const drawerRef = useRef<HTMLDivElement>(null);
  const headerRef = useRef<HTMLElement>(null);
  // ドロワーと幕はヘッダーの下から出す（開くボタンが隠れず、もう一度押して閉じられるように）
  const [headerBottom, setHeaderBottom] = useState(0);

  const toggle = () => {
    if (!open) setHeaderBottom(Math.max(0, headerRef.current?.getBoundingClientRect().bottom ?? 0));
    setOpen(!open);
  };

  // 開いたらドロワーそのものへフォーカスを移す（検索窓へ移すと、スマホではキーボードが出てドロワーが隠れる）
  useEffect(() => {
    if (drawer) drawerRef.current?.focus();
  }, [drawer]);

  // 開いている間は、フォーカスがどこにあっても Esc で閉じてボタンへ戻す
  useEffect(() => {
    if (!drawer) return;
    const onKey = (event: globalThis.KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      setOpen(false);
      toggleRef.current?.focus();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [drawer]);

  // ドロワーは本文に重ねて出すので、Tab キーで背面の本文へ抜けさせない
  const onDrawerKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== "Tab" || !drawerRef.current) return;
    event.preventDefault();
    const items = [...drawerRef.current.querySelectorAll<HTMLElement>(FOCUSABLE)];
    if (items.length === 0) return;
    const index = items.indexOf(document.activeElement as HTMLElement);
    const step = event.shiftKey ? -1 : 1;
    const next = index === -1 ? (step === 1 ? 0 : items.length - 1) : (index + step + items.length) % items.length;
    items[next].focus();
  };

  const close = () => setOpen(false);
  const label = open ? "メニューを隠す" : "メニューを表示";

  return (
    <>
      <header ref={headerRef} className="site-header">
        {narrow ? (
          <button
            ref={toggleRef}
            type="button"
            className="site-menu-toggle"
            aria-expanded={open}
            aria-controls="site-drawer"
            title={label}
            onClick={toggle}
          >
            <MenuIcon />
            <span className="visually-hidden">{label}</span>
          </button>
        ) : null}
        {/* `/` は Proxy が人ごとの「最初に開くリーグ」へ移すので、画面内の遷移（プリフェッチ・ルーターのキャッシュ）を使わず、
            毎回サーバーに聞く（設定を変えた直後に古いリーグへ移らないように。AC144） */}
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
        <a href="/" className="site-title">
          <SiteIcon />
          TableTrace
        </a>
        {/* サーバーの描画は広い画面として描く。狭い画面では、読み込んだ直後も CSS で隠す */}
        {narrow ? null : (
          <>
            <nav className="site-nav" aria-label="サイトのメニュー">
              <ul>
                {NAV_ITEMS.map((item) => (
                  <li key={item.href}>
                    <Link href={item.href} className="site-nav-item" aria-current={navCurrent(item.href, pathname)}>
                      {item.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
            <div className="site-header-tools">
              <ClubSearch />
              <Link
                href={SETTINGS_ITEM.href}
                className="site-settings"
                aria-label={SETTINGS_ITEM.label}
                title={SETTINGS_ITEM.label}
                aria-current={navCurrent(SETTINGS_ITEM.href, pathname)}
              >
                <SettingsIcon />
              </Link>
            </div>
          </>
        )}
      </header>
      {/* ヘッダーには backdrop-filter があり、中の position: fixed がヘッダー基準になるので、ドロワーはヘッダーの外に置く */}
      {drawer ? (
        <>
          <div className="site-drawer-backdrop" style={{ top: headerBottom }} aria-hidden onClick={close} />
          <div
            ref={drawerRef}
            id="site-drawer"
            className="site-drawer"
            style={{ top: headerBottom }}
            tabIndex={-1}
            onKeyDown={onDrawerKeyDown}
          >
            <ClubSearch onNavigate={close} />
            <nav aria-label="サイトのメニュー">
              <ul>
                {[...NAV_ITEMS, SETTINGS_ITEM].map((item) => (
                  <li key={item.href}>
                    <Link href={item.href} className="nav-item" aria-current={navCurrent(item.href, pathname)} onClick={close}>
                      {item === SETTINGS_ITEM ? <SettingsIcon /> : null}
                      <span>{item.label}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          </div>
        </>
      ) : null}
    </>
  );
}
