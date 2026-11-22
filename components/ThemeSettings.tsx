"use client";

import { useId, useSyncExternalStore } from "react";
import { applyTheme, readTheme, saveTheme, THEME_KEY, THEME_OPTIONS, type Theme } from "@/lib/theme";

// 同じタブの中で選び直したときと、ほかのタブで変えたとき（storage）に読み直す
const listeners = new Set<() => void>();
function subscribe(onChange: () => void) {
  listeners.add(onChange);
  const onStorage = (event: StorageEvent) => {
    if (event.key !== THEME_KEY && event.key !== null) return;
    // ほかのタブで変えたら、このタブの表示も合わせる（ラジオだけ変わって色が残らないように）
    applyTheme(readTheme());
    onChange();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(onChange);
    window.removeEventListener("storage", onStorage);
  };
}

/** 設定ページの「テーマ」（spec 4 章「設定ページ」）。選ぶとすぐにその表示になる */
export function ThemeSettings() {
  // サーバーでは localStorage が読めないので「端末の設定に合わせる」で描く
  const theme = useSyncExternalStore(subscribe, readTheme, () => "system" as Theme);
  const headingId = useId();

  const choose = (next: Theme) => {
    saveTheme(next);
    for (const listener of listeners) listener();
  };

  return (
    <div className="settings-group">
      <h3 id={headingId}>テーマ</h3>
      <div role="radiogroup" aria-labelledby={headingId} className="settings-options">
        {THEME_OPTIONS.map(({ theme: value, label }) => (
          <label key={value} className="settings-option">
            <input type="radio" name="theme" value={value} checked={theme === value} onChange={() => choose(value)} />
            <span>{label}</span>
          </label>
        ))}
      </div>
    </div>
  );
}
