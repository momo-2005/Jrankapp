import Link from "next/link";
import { footerGroups } from "@/lib/footerNav";

/**
 * フッターのサイトマップ（spec 4 章「全画面共通：フッター」。AC141）。
 * まとまりの名前は見出しにしない（ページの見出しの構造を崩さないため）。リンクは同じタブで開く
 */
export function SiteFooterNav() {
  return (
    <nav className="footer-nav" aria-label="サイトマップ">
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
  );
}
