"use client";

import Link from "next/link";
import { useCallback, useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { addMonths, homeHref, monthCells, parseDateKey } from "@/lib/home";
import { CalendarIcon } from "./NavIcons";

type Props = {
  /** 選んでいる日 */
  selected: string;
  today: string;
  /** 試合のある日（古い順） */
  matchDates: readonly string[];
};

const WEEKDAY_HEADERS = ["日", "月", "火", "水", "木", "金", "土"];

type Month = [number, number];

const monthIndex = ([y, mo]: Month) => y * 12 + mo;
const monthOf = (key: string): Month => {
  const [y, mo] = parseDateKey(key)!;
  return [y, mo];
};

/**
 * ホームページのカレンダー（spec 4 章「トップページ `/`（ホームページ）」）。
 * アイコンのボタンで開き、暗い幕の上にパネルを重ねる（下の試合の一覧は動かさない）。月の移動はブラウザの中だけで行う。
 * パネルの位置の基準は日付の切り替えの行（.home-date-nav）で、行の真ん中に揃える
 */
export function HomeCalendar({ selected, today, matchDates }: Props) {
  const [open, setOpen] = useState(false);
  const [month, setMonth] = useState<Month>(() => monthOf(selected));
  const panelId = useId();
  const buttonRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  const dates = useMemo(() => new Set(matchDates), [matchDates]);
  // 移れる月：最初に試合がある月〜最後に試合がある月（選んでいる日がその外なら、その月まで広げる）
  const [min, max] = useMemo(() => {
    const candidates = [selected, ...(matchDates.length > 0 ? [matchDates[0], matchDates.at(-1)!] : [])].map(monthOf);
    const indexes = candidates.map(monthIndex);
    return [Math.min(...indexes), Math.max(...indexes)];
  }, [selected, matchDates]);

  /** 閉じて、ボタンへフォーカスを戻す（幕・Esc・ボタンのどれで閉じても同じ） */
  const close = useCallback(() => {
    setOpen(false);
    buttonRef.current?.focus();
  }, []);

  // 開いたら選んでいる日（その月に無ければパネル）へフォーカスを移し、Esc で閉じる
  useEffect(() => {
    if (!open) return;
    const panel = panelRef.current;
    (panel?.querySelector<HTMLElement>('[aria-current="date"]') ?? panel)?.focus();
    const onKey = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape") close();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, close]);

  // 開いている間、Tab / Shift+Tab はパネルの中だけを回る
  const onPanelKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== "Tab") return;
    const items = Array.from(
      event.currentTarget.querySelectorAll<HTMLElement>("button:not(:disabled), a[href]"),
    );
    if (items.length === 0) return;
    const first = items[0];
    const last = items[items.length - 1];
    const active = document.activeElement;
    if (event.shiftKey && (active === first || active === event.currentTarget)) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && active === last) {
      event.preventDefault();
      first.focus();
    }
  };

  const [y, mo] = month;
  const cells = monthCells(y, mo);

  return (
    <div className="home-calendar" data-open={open}>
      <button
        ref={buttonRef}
        type="button"
        className="home-calendar-toggle"
        aria-label="カレンダー"
        title="カレンダー"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => (open ? close() : setOpen(true))}
      >
        <CalendarIcon />
      </button>
      {open ? (
        <>
          <div className="home-calendar-backdrop" aria-hidden onClick={close} />
          <div
            ref={panelRef}
            id={panelId}
            className="home-calendar-panel"
            role="dialog"
            aria-modal="true"
            aria-label="カレンダー"
            tabIndex={-1}
            onKeyDown={onPanelKeyDown}
          >
            <div className="home-calendar-head">
              <button
                type="button"
                className="action-button"
                aria-label="前の月"
                disabled={monthIndex(month) <= min}
                onClick={() => setMonth((m) => addMonths(m, -1))}
              >
                ‹
              </button>
              <h3 aria-live="polite">
                {y}年{mo}月
              </h3>
              <button
                type="button"
                className="action-button"
                aria-label="次の月"
                disabled={monthIndex(month) >= max}
                onClick={() => setMonth((m) => addMonths(m, 1))}
              >
                ›
              </button>
            </div>
            <div className="home-calendar-grid">
              {WEEKDAY_HEADERS.map((w) => (
                <span key={w} className="home-calendar-weekday" aria-hidden>
                  {w}
                </span>
              ))}
              {cells.map((key, i) => {
                if (!key) return <span key={`blank-${i}`} className="home-calendar-blank" />;
                const [, m, d] = parseDateKey(key)!;
                const hasMatch = dates.has(key);
                const classes = ["home-calendar-day"];
                if (key === today) classes.push("is-today");
                if (hasMatch) classes.push("has-match");
                return (
                  <Link
                    key={key}
                    href={homeHref(key, today)}
                    className={classes.join(" ")}
                    aria-current={key === selected ? "date" : undefined}
                    aria-label={hasMatch ? `${m}月${d}日 試合あり` : `${m}月${d}日`}
                    data-date={key}
                    onClick={() => setOpen(false)}
                  >
                    {d}
                  </Link>
                );
              })}
            </div>
          </div>
        </>
      ) : null}
    </div>
  );
}
