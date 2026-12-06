import Link from "next/link";
import { addDays, formatDayLong, formatDayShort, homeHref, type DayCupRow, type DayMatchRow } from "@/lib/home";
import type { HomeCategory } from "@/lib/homeCategories";
import { ClubBar } from "./ClubBar";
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
  /** 各カテゴリの順位（サーバー側で上位 3 行だけにしたもの。AC142） */
  categories?: readonly HomeCategory[];
};

/** 各カテゴリのまとまり：小見出し・第 L 節終了時点の上位 3 クラブ・ページへのリンク */
function HomeCategoryCard({ item }: { item: HomeCategory }) {
  return (
    <section className="home-category" aria-labelledby={`home-category-${item.category}`}>
      <h2 id={`home-category-${item.category}`}>{item.title}</h2>
      {item.round === 0 ? (
        <p className="home-category-note">開幕前です</p>
      ) : (
        <>
          <p className="home-category-note">第{item.round}節終了時点</p>
          <table className="home-category-table">
            <thead>
              <tr>
                <th scope="col">順位</th>
                <th scope="col">クラブ</th>
                <th scope="col">勝ち点</th>
              </tr>
            </thead>
            <tbody>
              {item.rows.map((row) => (
                <tr key={row.club.clubId}>
                  <td>{row.rank}</td>
                  <td>
                    <ClubBar club={row.club} />
                    <Link href={row.href}>{row.club.name}</Link>
                  </td>
                  <td>{row.points}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
      <p className="home-category-links">
        {item.standingsHref ? <Link href={item.standingsHref}>順位表</Link> : null}
        <Link href={item.chartHref}>勝ち点・順位推移</Link>
      </p>
    </section>
  );
}

/** ホームページ「日程・結果」（spec 4 章「トップページ `/`（ホームページ「日程・結果」）」） */
export function HomeView({ today, selected, rows, cupRows, matchDates, categories = [] }: Props) {
  const prev = addDays(selected, -1);
  const next = addDays(selected, 1);

  return (
    <>
      <div className="home">
        {/* サイトの入口として、何を見られる所かを見出しで伝える（AC142） */}
        <h1>Jリーグ 勝ち点・順位推移</h1>
        <div className="home-categories">
          {categories.map((item) => (
            <HomeCategoryCard key={item.category} item={item} />
          ))}
        </div>

        {/* カレンダーのボタンは見出しの文字のすぐ右（AC100）。パネルは見出しの行の下に重ねる */}
        <div className="home-head">
          <h2>日程・結果</h2>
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
    </>
  );
}
