// テーマ（spec 4 章「全画面共通：ライト / ダーク」「設定ページ」）。
// 「端末の設定に合わせる」は system。ライト・ダークは <html data-theme> と localStorage の jrank:theme に出す

export type Theme = "system" | "light" | "dark";

export const THEME_KEY = "jrank:theme";

/** 設定ページのラジオボタン（上から） */
export const THEME_OPTIONS: readonly { theme: Theme; label: string }[] = [
  { theme: "system", label: "端末の設定に合わせる" },
  { theme: "light", label: "ライト" },
  { theme: "dark", label: "ダーク" },
];

/** 覚えているテーマ。読めない・知らない値は端末に合わせる */
export function readTheme(): Theme {
  try {
    const stored = window.localStorage.getItem(THEME_KEY);
    return stored === "light" || stored === "dark" ? stored : "system";
  } catch {
    return "system";
  }
}

/** テーマを覚えて、すぐに表示へ反映する */
export function saveTheme(theme: Theme) {
  try {
    if (theme === "system") window.localStorage.removeItem(THEME_KEY);
    else window.localStorage.setItem(THEME_KEY, theme);
  } catch {
    // 覚えられなくても、今の表示には反映する
  }
  applyTheme(theme);
}

/** <html data-theme> にテーマを出す（端末に合わせるときは属性を消す） */
export function applyTheme(theme: Theme) {
  if (theme === "system") document.documentElement.removeAttribute("data-theme");
  else document.documentElement.setAttribute("data-theme", theme);
}

/**
 * 最初の描画より前に <head> で動かすスクリプト（読み込んだ直後に違う色が一瞬見えないように）。
 * React の外で動くので、ここだけは文字列で書く
 */
export const THEME_SCRIPT = `(function(){try{var t=localStorage.getItem(${JSON.stringify(THEME_KEY)});if(t==="light"||t==="dark")document.documentElement.setAttribute("data-theme",t)}catch(e){}})()`;
