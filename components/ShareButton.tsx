"use client";

import { useContext, useEffect, useId, useRef, useState, useSyncExternalStore } from "react";
import { useIsNarrow } from "@/lib/media";
import { PageCsvContext, type PageCsv } from "./pageCsv";
import { LineLogo, LinkIcon, MoreIcon, ShareIcon, XLogo } from "./SnsIcons";

/** 「リンクをコピーしました」を出しておく時間 */
export const SHARE_STATUS_MS = 3000;

/** X・LINE の投稿画面の URL（spec 4 章「全画面共通：共有」の共有の方法） */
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

const noSubscribe = () => () => {};
/** Web Share API があるか（サーバーでは無いものとして描く） */
const useCanShare = () =>
  useSyncExternalStore(
    noSubscribe,
    () => typeof navigator.share === "function",
    () => false,
  );

/**
 * 共有のボタン（spec 4 章「全画面共通：共有」）。共有アイコン 1 つで、押すと共有の方法
 * （X でポスト・LINE で送る・リンクをコピー・その他の方法で共有）の一覧を出す。
 * moreOnNarrow を付けると、760px 未満では「…」のボタン（読み上げ名「共有・ダウンロード」）になり、
 * 一覧の最後に区切り線をはさんでそのページの CSV のボタンを並べる（AC171）。CSV は csv か PageCsvContext から受け取る
 */
export function ShareButton({ moreOnNarrow = false, csv }: { moreOnNarrow?: boolean; csv?: PageCsv } = {}) {
  const narrow = useIsNarrow();
  const contextCsv = useContext(PageCsvContext);
  const more = moreOnNarrow && narrow;
  const pageCsv = more ? (csv ?? contextCsv) : null;
  const toggleLabel = more ? "共有・ダウンロード" : "共有";
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState("");
  const canShare = useCanShare();
  const menuId = useId();
  const rootRef = useRef<HTMLSpanElement>(null);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  // 開いている間：一覧の外を押す・Esc キー（ボタンへフォーカスを戻す）で閉じる
  useEffect(() => {
    if (!open) return;
    const onPointer = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      setOpen(false);
      toggleRef.current?.focus();
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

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

  const shareWithOs = async () => {
    const url = window.location.href;
    try {
      await navigator.share({ title: document.title, url });
    } catch (err) {
      // 利用者が共有メニューを閉じただけなら何もしない。それ以外（権限が無いなど）はコピーに切り替える
      if (err instanceof DOMException && err.name === "AbortError") return;
      await copy(url);
    }
  };

  /** 項目を選んだら一覧を閉じて、その方法で共有する */
  const choose = (action: () => void | Promise<void>) => {
    setOpen(false);
    // 押した項目は一覧ごと消えるので、フォーカスは共有のボタンへ戻す
    toggleRef.current?.focus();
    void action();
  };

  return (
    <span
      ref={rootRef}
      className="share"
      onBlur={(event) => {
        // Tab などでフォーカスが一覧の外へ出たら閉じる
        if (open && !rootRef.current?.contains(event.relatedTarget as Node | null)) setOpen(false);
      }}
    >
      <button
        ref={toggleRef}
        type="button"
        className="action-button share-toggle"
        aria-label={toggleLabel}
        title={toggleLabel}
        aria-haspopup="true"
        aria-expanded={open}
        aria-controls={menuId}
        onClick={() => setOpen(!open)}
      >
        {more ? <MoreIcon /> : <ShareIcon />}
      </button>
      {open ? (
        <ul id={menuId} className="share-menu" aria-label={more ? "共有・ダウンロード" : "共有の方法"}>
          <li>
            <button type="button" className="share-menu-item" onClick={() => choose(() => openSnsShare("x"))}>
              <XLogo />
              <span>X でポスト</span>
            </button>
          </li>
          <li>
            <button type="button" className="share-menu-item" onClick={() => choose(() => openSnsShare("line"))}>
              <LineLogo />
              <span>LINE で送る</span>
            </button>
          </li>
          <li>
            <button type="button" className="share-menu-item" onClick={() => choose(() => copy(window.location.href))}>
              <LinkIcon />
              <span>リンクをコピー</span>
            </button>
          </li>
          {canShare ? (
            <li>
              <button type="button" className="share-menu-item" onClick={() => choose(shareWithOs)}>
                <ShareIcon />
                <span>その他の方法で共有</span>
              </button>
            </li>
          ) : null}
          {pageCsv ? (
            <>
              <li role="separator" className="share-menu-separator" />
              <li>
                <button
                  type="button"
                  className="share-menu-item"
                  disabled={pageCsv.disabled}
                  onClick={() => choose(pageCsv.download)}
                >
                  <span>{pageCsv.label}</span>
                </button>
              </li>
            </>
          ) : null}
        </ul>
      ) : null}
      <span role="status" className="hint">
        {status}
      </span>
    </span>
  );
}
