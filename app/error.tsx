"use client"; // エラーの境界はクライアントコンポーネントでなければならない

import { useEffect } from "react";
import { ErrorFallback } from "@/components/ErrorFallback";

/** 表示中に起きたエラー（spec 4 章「全画面共通：エラーページ」）。ヘッダー・フッターは layout のまま残る */
export default function Error({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    // 画面には出さず、開発者がブラウザのコンソールで追えるようにだけ残す
    console.error(error);
  }, [error]);
  return <ErrorFallback retry={retry} />;
}
