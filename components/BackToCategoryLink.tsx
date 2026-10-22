"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";
import { CATEGORY_LABELS } from "@/lib/config";
import type { Category } from "@/lib/types";
import { isStoredQuery, lastQueryKey } from "@/lib/viewState";

const noSubscribe = () => () => {};

function readLastQuery(category: Category): string {
  try {
    const stored = window.sessionStorage.getItem(lastQueryKey(category)) ?? "";
    return isStoredQuery(stored) ? stored : "";
  } catch {
    return "";
  }
}

/** 「一覧へ戻る」。同じタブで最後に開いていた画面 1 の状態へ戻す（spec 4 章 画面 3） */
export function BackToCategoryLink({ category }: { category: Category }) {
  const query = useSyncExternalStore(
    noSubscribe,
    () => readLastQuery(category),
    () => "",
  );
  return (
    <Link href={`/${category}${query}`} className="back-link">
      ← {CATEGORY_LABELS[category]} 一覧へ戻る
    </Link>
  );
}
