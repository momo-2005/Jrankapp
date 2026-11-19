"use client";

import Link from "next/link";

/**
 * 表示中に起きたエラーの画面（spec 4 章「全画面共通：エラーページ」）。
 * app/error.tsx と app/global-error.tsx の両方で使う。エラーの中身は画面に出さない
 */
export function ErrorFallback({ retry }: { retry: () => void }) {
  return (
    <div className="error-page">
      <title>エラーが発生しました｜TableTrace</title>
      <h1>エラーが発生しました</h1>
      <p>時間をおいて、もう一度お試しください。</p>
      <ul className="error-page-links">
        <li>
          <button type="button" className="action-button" onClick={() => retry()}>
            もう一度読み込む
          </button>
        </li>
        <li>
          <Link href="/j1">J1 の順位推移を見る</Link>
        </li>
      </ul>
    </div>
  );
}
