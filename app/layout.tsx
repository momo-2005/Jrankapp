import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { SearchCatalogProvider } from "@/components/SearchCatalog";
import { SiteIcon } from "@/components/SiteIcon";
import clubs from "@/data/clubs.json";
import { buildSearchCatalog } from "@/lib/clubSearch";
import { getAllSeasons } from "@/lib/data";
import { DEFAULT_DESCRIPTION, descriptionMetadata } from "@/lib/pageDescriptions";
import type { ClubEntry } from "@/lib/types";
import { siteUrl } from "@/lib/site";
import { THEME_SCRIPT } from "@/lib/theme";
import "./globals.css";

export const metadata: Metadata = {
  // og:image などを絶対 URL にするための土台（spec 4 章「全画面共通：共有」）
  metadataBase: new URL(siteUrl()),
  title: "TableTrace｜Jリーグ 勝ち点・順位推移",
  // 下に説明文の無いページ（ホームページ・設定など）の既定（spec「全画面共通：検索エンジン向けの情報」。AC120）
  ...descriptionMetadata(DEFAULT_DESCRIPTION),
};

// ドロワーの中身を iPhone のノッチ・ホームバーから離すため、セーフエリアの値を使えるようにする。
// 拡大・縮小は禁止しない（spec 4 章「全画面共通：スマホでの使いやすさ」）
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

// クラブ検索の候補（spec 4 章「全画面共通：クラブ検索」）。サーバー側で一度だけ作り、ブラウザで探す
const searchCatalog = buildSearchCatalog(clubs as ClubEntry[], getAllSeasons());

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // data-theme は <head> のスクリプトが React より先に付けるので、食い違いの警告は出さない（spec「全画面共通：ライト / ダーク」）
    <html lang="ja" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body>
        <header className="site-header">
          <Link href="/" className="site-title">
            <SiteIcon />
            TableTrace
          </Link>
          <span className="site-subtitle">Jリーグ 勝ち点・順位推移</span>
        </header>
        <main className="site-main">
          <SearchCatalogProvider catalog={searchCatalog}>{children}</SearchCatalogProvider>
        </main>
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
