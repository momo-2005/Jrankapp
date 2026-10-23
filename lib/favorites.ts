// お気に入りクラブ（spec 4 章「全画面共通：お気に入りクラブ」）。ブラウザの localStorage だけに保存する
import { useCallback, useSyncExternalStore } from "react";

export const FAVORITES_KEY = "jrank:favorites";

/** 同じタブの中での変更を知らせる（storage イベントは別のタブにしか届かない） */
const FAVORITES_CHANGE = "jrank:favorites-change";

const CLUB_ID = /^[a-z0-9-]+$/;
const EMPTY: ReadonlySet<string> = new Set();

/** 保存された値 → clubId の集合。読めない値・形の違う要素は無視する */
export function parseFavorites(raw: string | null): ReadonlySet<string> {
  if (!raw) return EMPTY;
  try {
    const value: unknown = JSON.parse(raw);
    if (!Array.isArray(value)) return EMPTY;
    return new Set(value.filter((v): v is string => typeof v === "string" && CLUB_ID.test(v)));
  } catch {
    return EMPTY;
  }
}

function readRaw(): string | null {
  try {
    return window.localStorage.getItem(FAVORITES_KEY);
  } catch {
    return null;
  }
}

// useSyncExternalStore は毎回同じ値を返す必要があるので、保存された文字列ごとに解析結果を覚えておく
let cachedRaw: string | null = null;
let cachedSet: ReadonlySet<string> = EMPTY;

function getSnapshot(): ReadonlySet<string> {
  const raw = readRaw();
  if (raw !== cachedRaw) {
    cachedRaw = raw;
    cachedSet = parseFavorites(raw);
  }
  return cachedSet;
}

/** サーバーではお気に入りが分からないので、なしで描く */
const getServerSnapshot = () => EMPTY;

function subscribe(onChange: () => void) {
  const onStorage = (e: StorageEvent) => {
    if (e.key === null || e.key === FAVORITES_KEY) onChange();
  };
  window.addEventListener("storage", onStorage);
  window.addEventListener(FAVORITES_CHANGE, onChange);
  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(FAVORITES_CHANGE, onChange);
  };
}

/** お気に入りに入れる / 外す。保存できなくてもエラーにしない */
export function toggleFavorite(clubId: string): void {
  const current = [...getSnapshot()];
  const next = current.includes(clubId) ? current.filter((id) => id !== clubId) : [...current, clubId];
  try {
    window.localStorage.setItem(FAVORITES_KEY, JSON.stringify(next));
  } catch {
    return;
  }
  window.dispatchEvent(new Event(FAVORITES_CHANGE));
}

/** お気に入りの clubId の集合と、切り替える関数 */
export function useFavorites(): { favorites: ReadonlySet<string>; toggle: (clubId: string) => void } {
  const favorites = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const toggle = useCallback((clubId: string) => toggleFavorite(clubId), []);
  return { favorites, toggle };
}
