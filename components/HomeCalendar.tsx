"use client";

import Link from "next/link";
import { useId, useMemo, useState } from "react";
import { addMonths, homeHref, monthCells, parseDateKey } from "@/lib/home";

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

/** ホームページのカレンダー（spec 4 章「トップページ `/`（ホームページ）」）。月の移動はブラウザの中だけで行う */
export function HomeCalendar({ selected, today, matchDates }: Props) {
  const [open, setOpen] = useState(false);
  const [month, setMonth] = useState<Month>(() => monthOf(selected));
  const panelId = useId();

  const dates = useMemo(() => new Set(matchDates), [matchDates]);
  // 移れる月：最初に試合がある月〜最後に試合がある月（選んでいる日がその外なら、その月まで広げる）
  const [min, max] = useMemo(() => {
    const candidates = [selected, ...(matchDates.length > 0 ? [matchDates[0], matchDates.at(-1)!] : [])].map(monthOf);
    const indexes = candidates.map(monthIndex);
    return [Math.min(...indexes), Math.max(...indexes)];
  }, [selected, matchDates]);

  const [y, mo] = month;
  const cells = monthCells(y, mo);

  return (
    <div className="home-calendar">
      <button
        type="button"
        className="action-button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((v) => !v)}
      >
        カレンダー
      </button>
      {open ? (
        <div id={panelId} className="home-calendar-panel">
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
                >
                  {d}
                </Link>
              );
            })}
          </div>
        </div>
      ) : null}
    </div>
  );
}
