"use client";

import { useEffect, useRef, useState } from "react";
import { RESULT_LABELS, recentMatchLabel, type ClubMatchRow } from "@/lib/clubDetail";

type Open = { index: number; by: "hover" | "focus" | "click" } | null;

/**
 * 直近 5 試合の丸と吹き出し（spec 4 章 画面 3）。
 * ホバー・フォーカスの間は出し、クリック（タップ）で出したものは、もう一度押す・ほかの場所を押すと閉じる。Esc はどれも閉じる
 */
export function RecentForm({ matches }: { matches: ClubMatchRow[] }) {
  const [open, setOpen] = useState<Open>(null);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    // iOS Safari はボタンを押してもフォーカスが移らず blur も来ないので、外側の押下を document で拾う
    const onPointerDown = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(null);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(null);
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  if (matches.length === 0) return <>—</>;

  return (
    <div className="recent-form" ref={ref}>
      {matches.map((row, i) => {
        const label = recentMatchLabel(row);
        const shown = open?.index === i;
        // 端の丸の吹き出しが画面の外にはみ出さないよう、左右の端では寄せる向きを変える
        const align = i < 2 ? "start" : i >= matches.length - 2 && matches.length > 2 ? "end" : "center";
        return (
          <span key={row.match.matchId} className="recent-item">
            <button
              type="button"
              className={`result-badge result-badge-${row.result}`}
              // 吹き出しの文は読み上げ名に含めるので、aria-describedby で二重に読ませない
              aria-label={`${label} ${RESULT_LABELS[row.result]}`}
              onMouseEnter={() => setOpen((o) => (o?.by === "click" ? o : { index: i, by: "hover" }))}
              onMouseLeave={(e) => {
                // フォーカスが残っていれば、フォーカスで出している状態に戻す
                const focused = document.activeElement === e.currentTarget;
                setOpen((o) => (o?.by === "hover" ? (focused ? { index: i, by: "focus" } : null) : o));
              }}
              onFocus={() => setOpen((o) => (o?.index === i ? o : { index: i, by: "focus" }))}
              onBlur={() => setOpen((o) => (o?.index === i ? null : o))}
              onClick={() => setOpen((o) => (o?.index === i && o.by === "click" ? null : { index: i, by: "click" }))}
            >
              {RESULT_LABELS[row.result]}
            </button>
            {shown ? (
              <span role="tooltip" className={`recent-tooltip recent-tooltip-${align}`}>
                {label}
              </span>
            ) : null}
          </span>
        );
      })}
    </div>
  );
}
