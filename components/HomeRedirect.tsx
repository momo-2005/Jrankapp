"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { FAVORITES_KEY } from "@/lib/favorites";
import { homeDestination } from "@/lib/homeDestination";
import type { Category } from "@/lib/types";

type Props = {
  /** 現行シーズンの clubId → カテゴリ（シーズンのデータ全体は送らない） */
  currentCategories: Readonly<Record<string, Category>>;
};

function readFavorites(): string | null {
  try {
    return window.localStorage.getItem(FAVORITES_KEY);
  } catch {
    return null;
  }
}

/** トップページ：お気に入りのカテゴリの画面 1 へ移る（spec 4 章「トップページ」） */
export function HomeRedirect({ currentCategories }: Props) {
  const router = useRouter();
  useEffect(() => {
    // 履歴を増やさない（戻るボタンで / に戻って、また飛ばされないように）
    router.replace(homeDestination(readFavorites(), currentCategories));
  }, [router, currentCategories]);

  return (
    <div className="home-redirect">
      <p role="status">読み込み中…</p>
      <p>
        <Link href="/j1">J1 の順位推移を見る</Link>
      </p>
    </div>
  );
}
