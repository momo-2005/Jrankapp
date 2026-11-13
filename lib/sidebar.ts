// 画面 1 のサイドバーを畳んだかどうか（spec 4 章「画面 1：セクションタブ」）。ブラウザの localStorage に覚える
import { useCallback, useSyncExternalStore } from "react";

export const SIDEBAR_KEY = "jrank:sidebar";

/** 同じタブの中での変更を知らせる（storage イベントは別のタブにしか届かない） */
const SIDEBAR_CHANGE = "jrank:sidebar-change";

/** 保存できなかったときの値。保存できないブラウザでも、開いている間は畳めるようにする */
let memory: boolean | null = null;

function getSnapshot(): boolean {
  if (memory !== null) return memory;
  try {
    const raw = window.localStorage.getItem(SIDEBAR_KEY);
    if (raw === "collapsed") return true;
    if (raw === "expanded") return false;
  } catch {
    // 読めないときは開いた状態
  }
  return false;
}

/** サーバーでは保存した値が分からないので、開いた状態で描く */
const getServerSnapshot = () => false;

function subscribe(onChange: () => void) {
  const onStorage = (e: StorageEvent) => {
    if (e.key === null || e.key === SIDEBAR_KEY) onChange();
  };
  window.addEventListener("storage", onStorage);
  window.addEventListener(SIDEBAR_CHANGE, onChange);
  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(SIDEBAR_CHANGE, onChange);
  };
}

export function setSidebarCollapsed(collapsed: boolean): void {
  try {
    window.localStorage.setItem(SIDEBAR_KEY, collapsed ? "collapsed" : "expanded");
    memory = null;
  } catch {
    // 保存できなくても、メモリの値で切り替える
    memory = collapsed;
  }
  window.dispatchEvent(new Event(SIDEBAR_CHANGE));
}

/** サイドバーを畳んでいるかと、切り替える関数 */
export function useSidebarCollapsed(): { collapsed: boolean; toggle: () => void } {
  const collapsed = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const toggle = useCallback(() => setSidebarCollapsed(!getSnapshot()), []);
  return { collapsed, toggle };
}
