// X・LINE の共有ボタンのロゴ（spec 4 章「全画面共通：共有」）。20px。ボタンの読み上げ名があるので、アイコンは読み上げない
import type React from "react";

/** X のマーク。色は文字色（ライトは黒、ダークは白） */
export function XLogo() {
  return (
    <svg className="sns-icon" width="20" height="20" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path
        fill="currentColor"
        d="M18.901 1.153h3.68l-8.04 9.19L24 22.846h-7.406l-5.8-7.584-6.638 7.584H.474l8.6-9.83L0 1.154h7.594l5.243 6.932ZM17.61 20.644h2.039L6.486 3.24H4.298Z"
      />
    </svg>
  );
}

/** LINE のマーク。緑の角丸の正方形に白の吹き出し（吹き出しの中の文字は緑） */
export function LineLogo() {
  return (
    <svg className="sns-icon" width="20" height="20" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <rect width="24" height="24" rx="5.5" fill="#06C755" />
      <path
        fill="#fff"
        d="M12 4.2c-4.42 0-8 2.92-8 6.52 0 3.23 2.84 5.93 6.68 6.44.26.06.61.17.7.4.08.2.05.52.03.73l-.11.69c-.03.2-.16.79.69.43.86-.36 4.62-2.72 6.3-4.66C19.45 13.48 20 12.18 20 10.72c0-3.6-3.58-6.52-8-6.52Z"
      />
      <g fill="#06C755">
        <path d="M6.9 8.55c.24 0 .43.19.43.42v2.77h1.18c.23 0 .42.19.42.43 0 .23-.19.42-.42.42H6.9a.42.42 0 0 1-.42-.42V8.97c0-.23.19-.42.42-.42Z" />
        <path d="M9.6 8.55c.23 0 .42.19.42.42v3.2c0 .23-.19.42-.42.42a.42.42 0 0 1-.42-.42v-3.2c0-.23.19-.42.42-.42Z" />
        <path d="M10.84 8.97c0-.18.12-.34.29-.4a.42.42 0 0 1 .46.15l1.66 2.24V8.97c0-.23.19-.42.42-.42.23 0 .42.19.42.42v3.2a.42.42 0 0 1-.76.25l-1.65-2.23v1.98c0 .23-.19.42-.42.42a.42.42 0 0 1-.42-.42v-3.2Z" />
        <path d="M14.4 8.97c0-.23.19-.42.42-.42h1.6c.23 0 .42.19.42.42 0 .24-.19.43-.42.43h-1.18v.75h1.18c.23 0 .42.19.42.42 0 .24-.19.43-.42.43h-1.18v.75h1.18c.23 0 .42.19.42.42 0 .24-.19.43-.42.43h-1.6a.42.42 0 0 1-.42-.43v-3.2Z" />
      </g>
    </svg>
  );
}

/** 線画のアイコン（20px・currentColor）。共有のボタンと一覧の「リンクをコピー」「その他の方法で共有」に使う */
function LineIcon({ children }: { children: React.ReactNode }) {
  return (
    <svg
      className="sns-icon"
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {children}
    </svg>
  );
}

/** 共有アイコン：箱から上向きの矢印が出る形（SNS でよく見る形） */
export function ShareIcon() {
  return (
    <LineIcon>
      <path d="M12 3v12" />
      <path d="M7.5 7.5 12 3l4.5 4.5" />
      <path d="M8 11H6.5A1.5 1.5 0 0 0 5 12.5v7A1.5 1.5 0 0 0 6.5 21h11a1.5 1.5 0 0 0 1.5-1.5v-7a1.5 1.5 0 0 0-1.5-1.5H16" />
    </LineIcon>
  );
}

/** 「…」のアイコン（横に並ぶ 3 つの点。共有・ダウンロードの一覧を開くボタン。AC171） */
export function MoreIcon() {
  return (
    <svg className="sns-icon" width="20" height="20" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <circle cx="5" cy="12" r="2" fill="currentColor" />
      <circle cx="12" cy="12" r="2" fill="currentColor" />
      <circle cx="19" cy="12" r="2" fill="currentColor" />
    </svg>
  );
}

/** リンク（鎖）のアイコン */
export function LinkIcon() {
  return (
    <LineIcon>
      <path d="M10 14a4.5 4.5 0 0 0 6.36 0l3-3a4.5 4.5 0 0 0-6.36-6.36l-1.25 1.25" />
      <path d="M14 10a4.5 4.5 0 0 0-6.36 0l-3 3a4.5 4.5 0 0 0 6.36 6.36l1.25-1.25" />
    </LineIcon>
  );
}
