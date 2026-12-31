"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

// 横にスクロールする表の、続きの印（spec「全画面共通：スマホの画面」のフェーズ 3。AC170）。
// 右にまだ続きがある間は表の欄の右端に影を出し、表が画面に収まらないときは表の上に「横にスクロールできます →」と出す。
// 文と影は 760px 未満だけ CSS で見せる（760px 以上の見た目は変えない）

type Hint = { scrollable: boolean; more: boolean };

// labelledBy を渡すと、欄をキーボードでも横にスクロールできる（Tab で止まり、矢印キーで動く）
export function ScrollHint({ children, labelledBy }: { children: ReactNode; labelledBy?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [hint, setHint] = useState<Hint>({ scrollable: false, more: false });

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const update = () => {
      const scrollable = el.scrollWidth > el.clientWidth + 1;
      // 右端までスクロールしたら影を消す（小数の誤差で 1px 残ることがあるので余裕をみる）
      const more = scrollable && el.scrollLeft + el.clientWidth < el.scrollWidth - 1;
      setHint((prev) => (prev.scrollable === scrollable && prev.more === more ? prev : { scrollable, more }));
    };
    // 最初の判定は描画のあと（レイアウトが決まってから）にする
    const frame = requestAnimationFrame(update);
    el.addEventListener("scroll", update, { passive: true });
    const observer = typeof ResizeObserver === "function" ? new ResizeObserver(update) : null;
    observer?.observe(el);
    return () => {
      cancelAnimationFrame(frame);
      el.removeEventListener("scroll", update);
      observer?.disconnect();
    };
  }, []);

  return (
    <>
      {hint.scrollable ? <p className="scroll-hint">横にスクロールできます →</p> : null}
      <div className="scroll-fade" data-more={hint.more}>
        <div
          ref={ref}
          className="table-scroll"
          {...(labelledBy ? { tabIndex: 0, role: "region", "aria-labelledby": labelledBy } : {})}
        >
          {children}
        </div>
      </div>
    </>
  );
}
