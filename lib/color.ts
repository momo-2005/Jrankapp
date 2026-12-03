import type { CSSProperties } from "react";

/** ダーク表示のカード背景（spec 4 章「全画面共通：ライト / ダーク」）。globals.css の --surface と同じ値 */
export const DARK_SURFACE = "#18181b";
/** ダーク用の色と DARK_SURFACE との最小コントラスト比 */
export const MIN_DARK_CONTRAST = 3;
/** ライト表示の背景（spec 4 章「全画面共通：ライト / ダーク」）。globals.css の --bg と同じ値 */
export const LIGHT_BG = "#fafaf8";
/** ライト用の色と LIGHT_BG との最小コントラスト比（デジタル庁デザインシステムの「文字以外の要素は 3:1 以上」） */
export const MIN_LIGHT_CONTRAST = 3;

type Rgb = [number, number, number];
type Hsl = [number, number, number];

const parseHex = (hex: string): Rgb => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as Rgb;

const toHex = (rgb: Rgb) => `#${rgb.map((v) => Math.round(v).toString(16).padStart(2, "0")).join("").toUpperCase()}`;

/** WCAG 2 の相対輝度 */
function luminance(rgb: Rgb): number {
  const [r, g, b] = rgb.map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** WCAG 2 のコントラスト比（1〜21） */
export function contrastRatio(a: string, b: string): number {
  const [hi, lo] = [luminance(parseHex(a)), luminance(parseHex(b))].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

/** 色相（0〜360）・彩度・明度（0〜1） */
export function rgbToHsl([r, g, b]: Rgb): Hsl {
  const [rn, gn, bn] = [r / 255, g / 255, b / 255];
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  const d = max - min;
  if (d === 0) return [0, 0, l];
  const s = d / (1 - Math.abs(2 * l - 1));
  const h =
    max === rn ? ((gn - bn) / d + 6) % 6 : max === gn ? (bn - rn) / d + 2 : (rn - gn) / d + 4;
  return [h * 60, s, l];
}

function hslToRgb([h, s, l]: Hsl): Rgb {
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;
  const [r, g, b] =
    h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
  return [(r + m) * 255, (g + m) * 255, (b + m) * 255];
}

export const hexToHsl = (hex: string): Hsl => rgbToHsl(parseHex(hex));

/**
 * ダーク用の色：色相・彩度を保ったまま明度だけを上げ、DARK_SURFACE とのコントラスト比が
 * MIN_DARK_CONTRAST 以上になる最小の明度にする（もともと足りていればそのまま）
 */
export function darkModeColor(color: string): string {
  let dark = darkColorCache.get(color);
  if (dark === undefined) {
    dark = computeDarkModeColor(color);
    darkColorCache.set(color, dark);
  }
  return dark;
}

/** グラフの再描画（ホバーでの強調など）のたびに計算し直さないよう、色ごとに結果を覚えておく */
const darkColorCache = new Map<string, string>();

function computeDarkModeColor(color: string): string {
  if (contrastRatio(color, DARK_SURFACE) >= MIN_DARK_CONTRAST) return color;
  const [h, s, l] = hexToHsl(color);
  for (let step = Math.ceil(l * 100); step <= 100; step++) {
    const candidate = toHex(hslToRgb([h, s, step / 100]));
    if (contrastRatio(candidate, DARK_SURFACE) >= MIN_DARK_CONTRAST) return candidate;
  }
  return "#FFFFFF";
}

/**
 * ライト用の色：色相・彩度を保ったまま明度だけを下げ、LIGHT_BG とのコントラスト比が
 * MIN_LIGHT_CONTRAST 以上になる最大の明度にする（もともと足りていればそのまま。spec AC116）
 */
export function lightModeColor(color: string): string {
  let light = lightColorCache.get(color);
  if (light === undefined) {
    light = computeLightModeColor(color);
    lightColorCache.set(color, light);
  }
  return light;
}

const lightColorCache = new Map<string, string>();

function computeLightModeColor(color: string): string {
  if (contrastRatio(color, LIGHT_BG) >= MIN_LIGHT_CONTRAST) return color;
  const [h, s, l] = hexToHsl(color);
  for (let step = Math.floor(l * 100); step >= 0; step--) {
    const candidate = toHex(hslToRgb([h, s, step / 100]));
    if (contrastRatio(candidate, LIGHT_BG) >= MIN_LIGHT_CONTRAST) return candidate;
  }
  return "#000000";
}

/** クラブカラーを持つ要素に渡す CSS 変数。どちらを使うかは globals.css が配色設定で切り替える */
export function clubColorVars(color: string): CSSProperties {
  return {
    "--club": color,
    "--club-light": lightModeColor(color),
    "--club-dark": darkModeColor(color),
  } as CSSProperties;
}
