// 画面幅の判定（spec 4 章「画面 1：セクションタブ」の 760px の区切り）
import { useState, useSyncExternalStore } from "react";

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

const subscribeNever = () => () => {};

/**
 * 読み込んだ時点で画面幅が 760px 未満だったか（spec「全画面共通：スマホの画面」の初めの選択。AC166）。
 * サーバーの描画とハイドレーションの間は false で、ブラウザで描いたときの幅を覚え、そのあと幅が変わっても変えない
 */
export function useNarrowAtLoad(): boolean {
  const hydrated = useSyncExternalStore(subscribeNever, () => true, () => false);
  const narrow = useIsNarrow();
  const [atLoad, setAtLoad] = useState<boolean | null>(null);
  if (hydrated && atLoad === null) setAtLoad(narrow);
  return atLoad ?? false;
}

/** ヘッダーのナビゲーションの区切り。globals.css の @media (max-width: 959px) と同じ（spec「全画面共通：ヘッダーのナビゲーション」） */
export const NAV_NARROW_QUERY = "(max-width: 959px)";

const navQuery = () => (typeof window.matchMedia === "function" ? window.matchMedia(NAV_NARROW_QUERY) : null);

function subscribeNav(onChange: () => void) {
  const list = navQuery();
  list?.addEventListener("change", onChange);
  return () => list?.removeEventListener("change", onChange);
}

/** 画面幅が 960px 未満か（ナビゲーションをドロワーにまとめる幅）。サーバーと、matchMedia の無い環境では広い画面として扱う */
export function useIsNavNarrow(): boolean {
  return useSyncExternalStore(
    subscribeNav,
    () => navQuery()?.matches ?? false,
    () => false,
  );
}
