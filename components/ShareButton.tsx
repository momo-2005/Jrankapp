"use client";

import { useEffect, useRef, useState } from "react";
import { LineLogo, XLogo } from "./SnsIcons";

/** 「リンクをコピーしました」を出しておく時間 */
export const SHARE_STATUS_MS = 3000;

/** X・LINE の投稿画面の URL（spec 4 章「全画面共通：共有」の X・LINE のボタン） */
export function snsShareUrl(sns: "x" | "line", url: string, title: string): string {
  const u = encodeURIComponent(url);
  return sns === "x"
    ? `https://x.com/intent/post?text=${encodeURIComponent(title)}&url=${u}`
    : `https://social-plugins.line.me/lineit/share?url=${u}`;
}

/** 押したときの URL（クエリ込み）で、投稿画面を新しいタブで開く */
function openSnsShare(sns: "x" | "line") {
  window.open(snsShareUrl(sns, window.location.href, document.title), "_blank", "noopener,noreferrer");
}

/**
 * 共有ボタン（spec 4 章「全画面共通：共有」）。OS の共有メニューがあればそれを開き、
 * 無ければ今の URL（クエリ込み）をコピーする
 */
export function ShareButton() {
  const [status, setStatus] = useState("");
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  const show = (message: string) => {
    clearTimeout(timer.current);
    setStatus(message);
    timer.current = setTimeout(() => setStatus(""), SHARE_STATUS_MS);
  };

  const copy = async (url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      show("リンクをコピーしました");
    } catch {
      show("コピーできませんでした");
    }
  };

  const share = async () => {
    const url = window.location.href;
    if (typeof navigator.share === "function") {
      try {
        await navigator.share({ title: document.title, url });
        return;
      } catch (err) {
        // 利用者が共有メニューを閉じただけなら何もしない
        if (err instanceof DOMException && err.name === "AbortError") return;
      }
    }
    await copy(url);
  };

  return (
    <span className="share">
      <button type="button" className="action-button" onClick={share}>
        共有
      </button>
      <button
        type="button"
        className="action-button sns-button"
        aria-label="X でポスト"
        title="X でポスト"
        onClick={() => openSnsShare("x")}
      >
        <XLogo />
      </button>
      <button
        type="button"
        className="action-button sns-button"
        aria-label="LINE で送る"
        title="LINE で送る"
        onClick={() => openSnsShare("line")}
      >
        <LineLogo />
      </button>
      <span role="status" className="hint">
        {status}
      </span>
    </span>
  );
}
