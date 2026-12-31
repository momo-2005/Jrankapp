"use client";

import { useState, type ReactNode } from "react";

/** サイトマップの nav の id（ボタンの aria-controls が指す） */
export const FOOTER_NAV_ID = "site-footer-nav";

/**
 * フッターのサイトマップを折りたたむボタン（spec「全画面共通：スマホの画面」のフェーズ 4。AC172）。
 * 初めは閉じていて、押すと開き、もう一度押すと閉じる。開閉の状態は覚えない。
 * 閉じている間もリンクは HTML に残す（CSS で隠すだけ）。760px 以上はボタンを出さず、いつも開いている
 */
export function FooterNavToggle({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="footer-sitemap" data-open={open}>
      <button
        type="button"
        className="action-button footer-nav-toggle"
        aria-expanded={open}
        aria-controls={FOOTER_NAV_ID}
        onClick={() => setOpen(!open)}
      >
        サイトマップ
      </button>
      {children}
    </div>
  );
}
