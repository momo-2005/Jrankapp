"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";
import { CATEGORY_LABELS, SEASON } from "@/lib/config";
import { categoryPath } from "@/lib/seasons";
import type { Category } from "@/lib/types";
import { isStoredQuery, lastQueryKey } from "@/lib/viewState";

const noSubscribe = () => () => {};

function readLastQuery(category: Category, season: string): string {
  try {
    const stored = window.sessionStorage.getItem(lastQueryKey(category, season)) ?? "";
    return isStoredQuery(stored) ? stored : "";
  } catch {
    return "";
  }
}

/** 「一覧へ戻る」。同じタブで最後に開いていた画面 1 の状態へ戻す（spec 4 章 画面 3） */
export function BackToCategoryLink({ category, season = SEASON }: { category: Category; season?: string }) {
  const query = useSyncExternalStore(
    noSubscribe,
    () => readLastQuery(category, season),
    () => "",
  );
  return (
    <Link href={`${categoryPath(season, category)}${query}`} className="back-link">
      ← {CATEGORY_LABELS[category]} 一覧へ戻る
    </Link>
  );
}
