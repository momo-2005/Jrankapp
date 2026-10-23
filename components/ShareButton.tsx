"use client";

import { useEffect, useRef, useState } from "react";

/** 「リンクをコピーしました」を出しておく時間 */
export const SHARE_STATUS_MS = 3000;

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
      <span role="status" className="hint">
        {status}
      </span>
    </span>
  );
}
