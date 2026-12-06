import { connection } from "next/server";
import { HomeView } from "@/components/HomeView";
import { getAllCupData, getClubEntries } from "@/lib/cupData";
import { getAllSeasons, getSeason } from "@/lib/data";
import { dayCupMatches, dayMatches, jstDateKey, matchDates, selectedDateKey } from "@/lib/home";
import { canonicalMetadata } from "@/lib/canonical";
import { homeCategories } from "@/lib/homeCategories";

// 正規の URL は `/`（`?date=` は付けない。spec「全画面共通：検索エンジン向けの情報」。AC140）
export const metadata = canonicalMetadata("/");

// 試合のある日の一覧は、データがビルド時に固まるので一度だけ作る
let cachedMatchDates: string[] | undefined;

/**
 * トップページ（spec 4 章「トップページ `/`（ホームページ）」）。
 * 「今日」が日ごとに変わるのでリクエストごとに描く。選んでいる日は `?date=YYYY-MM-DD`
 */
export default async function Home({ searchParams }: PageProps<"/">) {
  await connection();
  const today = jstDateKey(new Date());
  const selected = selectedDateKey((await searchParams).date, today);
  const seasons = getAllSeasons();
  const cups = getAllCupData();
  const clubs = new Map(getClubEntries().map((c) => [c.clubId, c]));
  cachedMatchDates ??= matchDates(seasons, cups);
  return (
    <HomeView
      today={today}
      selected={selected}
      rows={dayMatches(seasons, selected)}
      cupRows={dayCupMatches(cups, seasons, clubs, selected)}
      matchDates={cachedMatchDates}
      categories={homeCategories(getSeason)}
    />
  );
}
