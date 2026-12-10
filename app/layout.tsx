import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { Analytics } from "@vercel/analytics/next";
import { SearchCatalogProvider } from "@/components/SearchCatalog";
import { SiteFooterNav } from "@/components/SiteFooterNav";
import { SiteHeader } from "@/components/SiteHeader";
import clubs from "@/data/clubs.json";
import { buildSearchCatalog } from "@/lib/clubSearch";
import { getAllSeasons } from "@/lib/data";
import { DEFAULT_DESCRIPTION, descriptionMetadata } from "@/lib/pageDescriptions";
import type { ClubEntry } from "@/lib/types";
import { REPORT_FORM_URL, siteUrl } from "@/lib/site";
import { THEME_SCRIPT } from "@/lib/theme";
import "./globals.css";

export const metadata: Metadata = {
  // og:image などを絶対 URL にするための土台（spec 4 章「全画面共通：共有」）
  metadataBase: new URL(siteUrl()),
  // 「勝ち点推移グラフ」での検索に言葉を一致させる（AC159）
  title: "TableTrace｜Jリーグ 勝ち点推移グラフ・順位推移",
  // 下に説明文の無いページ（設定など）の既定（spec「全画面共通：検索エンジン向けの情報」。AC120）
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
        {/* ヘッダーの検索窓も候補を使うので、ヘッダーと本文の両方を包む */}
        <SearchCatalogProvider catalog={searchCatalog}>
          {/* spec 4 章「全画面共通：ヘッダーのナビゲーション」（AC133・AC134） */}
          <SiteHeader />
          <main className="site-main">{children}</main>
        </SearchCatalogProvider>
        {/* spec 4 章「全画面共通：フッター」（AC122） */}
        <footer className="site-footer">
          <SiteFooterNav />
          <p>TableTrace は、Jリーグ・各クラブとは関係のない非公式のファンサイトです。</p>
          {/* TheSportsDB の利用規約：データ元の明記とリンク */}
          <p>
            データ提供：
            <a href="https://www.thesportsdb.com" target="_blank" rel="noopener noreferrer">
              TheSportsDB
            </a>
          </p>
          <p>
            <a href={REPORT_FORM_URL} target="_blank" rel="noopener noreferrer">
              誤りの報告・お問い合わせ
            </a>
            ｜<Link href="/privacy">プライバシーポリシー</Link>
          </p>
        </footer>
        {/* アクセス解析（Vercel Web Analytics。Cookie を使わない。spec 3 章・AC124） */}
        <Analytics />
      </body>
    </html>
  );
}
