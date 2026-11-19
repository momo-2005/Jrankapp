import Link from "next/link";
import { CATEGORY_LABELS } from "@/lib/config";
import { addDays, formatDayLong, formatDayShort, homeHref, type DayMatchRow } from "@/lib/home";
import { CATEGORIES } from "@/lib/types";
import { CompareSidebarLayout } from "./CompareSidebarLayout";
import { HomeCalendar } from "./HomeCalendar";
import { HomeDayMatches } from "./HomeDayMatches";

type Props = {
  /** 今日（JST） */
  today: string;
  /** 選んでいる日（JST） */
  selected: string;
  /** 選んでいる日の試合（全シーズン・全カテゴリ。並べ替え済み） */
  rows: readonly DayMatchRow[];
  /** 試合のある日（カレンダーの印） */
  matchDates: readonly string[];
};

/** ホームページ（spec 4 章「トップページ `/`（ホームページ）」） */
export function HomeView({ today, selected, rows, matchDates }: Props) {
  const prev = addDays(selected, -1);
  const next = addDays(selected, 1);

  return (
    <CompareSidebarLayout compareCurrent={false}>
      <div className="home">
        <h1>ホーム</h1>

        <nav className="home-date-nav" aria-label="日付の切り替え">
          <Link href={homeHref(prev, today)} className="home-date-step" aria-label={`前の日 ${formatDayShort(prev)}`}>
            ‹ {formatDayShort(prev)}
          </Link>
          <p className="home-date-current">
            <span>{formatDayLong(selected)}</span>
            {selected === today ? <span className="home-date-today">今日</span> : null}
          </p>
          <Link href={homeHref(next, today)} className="home-date-step" aria-label={`次の日 ${formatDayShort(next)}`}>
            {formatDayShort(next)} ›
          </Link>
        </nav>
        {selected !== today ? (
          <p className="home-date-back">
            <Link href="/">今日に戻る</Link>
          </p>
        ) : null}

        {/* 選んでいる日が変わったら、カレンダーの月をその日の月に戻す */}
        <HomeCalendar key={selected} selected={selected} today={today} matchDates={matchDates} />

        <HomeDayMatches dayLabel={formatDayShort(selected)} rows={rows} />

        <section className="home-section" aria-labelledby="home-categories-heading">
          <h2 id="home-categories-heading">順位推移を見る</h2>
          <ul className="home-categories">
            {CATEGORIES.map((category) => (
              <li key={category}>
                <Link href={`/${category}`} className="action-button">
                  {CATEGORY_LABELS[category]}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </CompareSidebarLayout>
  );
}
