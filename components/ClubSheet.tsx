"use client";

import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { clubColorVars } from "@/lib/color";
import type { Club } from "@/lib/types";

// 「クラブを選ぶ」ボタンと、画面の下から出るパネル（spec「全画面共通：スマホの画面」のフェーズ 2。AC167）。
// ボタンはグラフの種類のプルダウンと同じ行（.progress-controls）に置き、その行ごと 760px 以上では CSS で隠す

/** パネルの中で Tab キーが回る先 */
const FOCUSABLE = "button, input";

type Props = {
  /** そのカテゴリの全クラブ（順位表の順） */
  clubs: Club[];
  selected: ReadonlySet<string>;
  onToggle: (clubId: string) => void;
  onSelectAll: () => void;
  onClearAll: () => void;
};

export function ClubSheet({ clubs, selected, onToggle, onSelectAll, onClearAll }: Props) {
  const [open, setOpen] = useState(false);
  const sheetId = useId();
  const buttonRef = useRef<HTMLButtonElement>(null);
  const sheetRef = useRef<HTMLDivElement>(null);
  const count = clubs.filter((club) => selected.has(club.clubId)).length;

  /** 閉じたら「クラブを選ぶ」ボタンへフォーカスを戻す */
  const close = () => {
    setOpen(false);
    buttonRef.current?.focus();
  };

  // 開いたらパネルの最初の部品へフォーカスを移す
  useEffect(() => {
    if (open) sheetRef.current?.querySelector<HTMLElement>(FOCUSABLE)?.focus();
  }, [open]);

  // 開いている間は、フォーカスがどこにあっても Esc で閉じる
  useEffect(() => {
    if (!open) return;
    const onKey = (event: globalThis.KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      setOpen(false);
      buttonRef.current?.focus();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  // パネルは本文に重ねて出すので、Tab キーで背面の本文へ抜けさせない
  const onSheetKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== "Tab" || !sheetRef.current) return;
    event.preventDefault();
    const items = [...sheetRef.current.querySelectorAll<HTMLElement>(FOCUSABLE)];
    if (items.length === 0) return;
    const index = items.indexOf(document.activeElement as HTMLElement);
    const step = event.shiftKey ? -1 : 1;
    const next = index === -1 ? (step === 1 ? 0 : items.length - 1) : (index + step + items.length) % items.length;
    items[next].focus();
  };

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        className="action-button club-sheet-toggle"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={open ? sheetId : undefined}
        onClick={() => setOpen(true)}
      >
        クラブを選ぶ {count}/{clubs.length}
      </button>
      {open ? (
        <>
          <div className="club-sheet-backdrop" aria-hidden onClick={close} />
          <div
            ref={sheetRef}
            id={sheetId}
            className="club-sheet"
            role="dialog"
            aria-modal="true"
            aria-label="表示するクラブ"
            onKeyDown={onSheetKeyDown}
          >
            <div className="club-sheet-head">
              <button type="button" className="club-sheet-action" onClick={onSelectAll}>
                全選択
              </button>
              <button type="button" className="club-sheet-action" onClick={onClearAll}>
                全解除
              </button>
              <button type="button" className="club-sheet-close" aria-label="閉じる" onClick={close}>
                <span aria-hidden>×</span>
              </button>
            </div>
            <ul className="club-sheet-list">
              {clubs.map((club) => (
                <li key={club.clubId}>
                  {/* 行全体が 1 つのラベル。どこを押してもチェックが切り替わる。詳細へのリンク「→」は置かない */}
                  <label className="club-sheet-row">
                    <input type="checkbox" checked={selected.has(club.clubId)} onChange={() => onToggle(club.clubId)} />
                    <span className="swatch" style={clubColorVars(club.color)} aria-hidden />
                    <span className="club-sheet-name">{club.name}</span>
                  </label>
                </li>
              ))}
            </ul>
          </div>
        </>
      ) : null}
    </>
  );
}
