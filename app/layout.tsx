import type { Metadata } from "next";
import Link from "next/link";
import { siteUrl } from "@/lib/site";
import "./globals.css";

export const metadata: Metadata = {
  // og:image などを絶対 URL にするための土台（spec 4 章「全画面共通：共有」）
  metadataBase: new URL(siteUrl()),
  title: "Jrank｜Jリーグ 勝ち点・順位推移",
  description: "J1・J2・J3 の今シーズンの勝ち点推移と順位推移を節ごとに見られるサイト",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ja">
      <body>
        <header className="site-header">
          <Link href="/j1" className="site-title">
            Jrank
          </Link>
          <span className="site-subtitle">Jリーグ 勝ち点・順位推移</span>
          <nav className="site-nav" aria-label="サイト">
            <Link href="/compare" className="site-nav-cta">
              データを比較
            </Link>
          </nav>
        </header>
        <main className="site-main">{children}</main>
        {/* TheSportsDB の利用規約：データ元の明記とリンク（spec 4 章 画面 1） */}
        <footer className="site-footer">
          データ提供：
          <a href="https://www.thesportsdb.com" target="_blank" rel="noopener noreferrer">
            TheSportsDB
          </a>
        </footer>
      </body>
    </html>
  );
}
