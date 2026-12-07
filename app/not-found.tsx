import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "ページが見つかりません｜TableTrace",
};

/** 404 ページ（spec 4 章「全画面共通：エラーページ」）。ヘッダーのナビゲーションはルートの layout が出す */
export default function NotFound() {
  return (
    <div className="error-page">
      <h1>ページが見つかりません</h1>
      <p>URL が間違っているか、ページが移動・削除された可能性があります。</p>
      <ul className="error-page-links">
        <li>
          <Link href="/j1">J1 の順位推移を見る</Link>
        </li>
        <li>
          <Link href="/compare">データを比較</Link>
        </li>
      </ul>
    </div>
  );
}
