"use client"; // エラーの境界はクライアントコンポーネントでなければならない

import { useEffect } from "react";
import { ErrorFallback } from "@/components/ErrorFallback";
import "./globals.css";

/** ルートの layout で起きたエラー（spec 4 章「全画面共通：エラーページ」）。layout の代わりに html から描く */
export default function GlobalError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <html lang="ja">
      <body>
        <main className="site-main">
          <ErrorFallback retry={retry} />
        </main>
      </body>
    </html>
  );
}
