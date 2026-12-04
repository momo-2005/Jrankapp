import Link from "next/link";
import { addDays, formatDayLong, formatDayShort, homeHref, type DayCupRow, type DayMatchRow } from "@/lib/home";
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
  /** 選んでいる日のカップ戦の試合（J クラブが出るもの。AC130） */
  cupRows?: readonly DayCupRow[];
  /** 試合のある日（カレンダーの印） */
  matchDates: readonly string[];
};

/** ホームページ「日程・結果」（spec 4 章「トップページ `/`（ホームページ「日程・結果」）」） */
export function HomeView({ today, selected, rows, cupRows, matchDates }: Props) {
  const prev = addDays(selected, -1);
  const next = addDays(selected, 1);

  return (
    <CompareSidebarLayout compareCurrent={false} homeCurrent>
      <div className="home">
        {/* カレンダーのボタンは見出しの文字のすぐ右（AC100）。パネルは見出しの行の下に重ねる */}
        <div className="home-head">
          <h1>日程・結果</h1>
          {/* 選んでいる日が変わったら、カレンダーの月をその日の月に戻す */}
          <HomeCalendar key={selected} selected={selected} today={today} matchDates={matchDates} />
        </div>

        <nav className="home-date-nav" aria-label="日付の切り替え">
          <Link href={homeHref(prev, today)} className="home-date-step" aria-label={`前の日 ${formatDayShort(prev)}`}>
            <span className="home-date-arrow" aria-hidden>
              ‹
            </span>{" "}
            <span>{formatDayShort(prev)}</span>
          </Link>
          <div className="home-date-center">
            <p className="home-date-current">
              <span>{formatDayLong(selected)}</span>
              {selected === today ? <span className="home-date-today">今日</span> : null}
            </p>
          </div>
          <Link href={homeHref(next, today)} className="home-date-step" aria-label={`次の日 ${formatDayShort(next)}`}>
            <span>{formatDayShort(next)}</span>{" "}
            <span className="home-date-arrow" aria-hidden>
              ›
            </span>
          </Link>
        </nav>
        {selected !== today ? (
          <p className="home-date-back">
            <Link href="/">今日に戻る</Link>
          </p>
        ) : null}

        <HomeDayMatches dayLabel={formatDayShort(selected)} rows={rows} cupRows={cupRows} />
      </div>
    </CompareSidebarLayout>
  );
}
