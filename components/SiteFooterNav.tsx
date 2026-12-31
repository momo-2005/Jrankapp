import Link from "next/link";
import { footerGroups } from "@/lib/footerNav";
import { FOOTER_NAV_ID, FooterNavToggle } from "./FooterNavToggle";

/**
 * フッターのサイトマップ（spec 4 章「全画面共通：フッター」。AC141）。
 * まとまりの名前は見出しにしない（ページの見出しの構造を崩さないため）。リンクは同じタブで開く。
 * 760px 未満では「サイトマップ」のボタンで開くまで閉じておく（AC172）
 */
export function SiteFooterNav() {
  return (
    <FooterNavToggle>
      <nav id={FOOTER_NAV_ID} className="footer-nav" aria-label="サイトマップ">
        {footerGroups().map((group) => (
          <div key={group.title} className="footer-nav-group">
            <p className="footer-nav-title">{group.title}</p>
            <ul>
              {group.links.map((link) => (
                <li key={link.href}>
                  <Link href={link.href}>{link.label}</Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>
    </FooterNavToggle>
  );
}
