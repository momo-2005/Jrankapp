// 画面幅の判定（spec 4 章「画面 1：セクションタブ」の 760px の区切り）
import { useSyncExternalStore } from "react";

/** globals.css の @media (max-width: 759px) と同じ区切り */
export const NARROW_QUERY = "(max-width: 759px)";

const query = () => (typeof window.matchMedia === "function" ? window.matchMedia(NARROW_QUERY) : null);

function subscribe(onChange: () => void) {
  const list = query();
  list?.addEventListener("change", onChange);
  return () => list?.removeEventListener("change", onChange);
}

/** 画面幅が 760px 未満か。サーバーと、matchMedia の無い環境では広い画面として扱う */
export function useIsNarrow(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => query()?.matches ?? false,
    () => false,
  );
}
