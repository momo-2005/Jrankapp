import type { Metadata } from "next";
import { connection } from "next/server";
import { HomeView } from "@/components/HomeView";
import { getAllCupData, getClubEntries } from "@/lib/cupData";
import { getAllSeasons } from "@/lib/data";
import { dayCupMatches, dayMatches, jstDateKey, matchDates, selectedDateKey } from "@/lib/home";
import { canonicalMetadata } from "@/lib/canonical";
import { descriptionMetadata, SCHEDULE_DESCRIPTION } from "@/lib/pageDescriptions";

// 正規の URL は `/schedule`（`?date=` は付けない。AC140・AC145）
export const metadata: Metadata = {
  title: "日程・結果｜TableTrace",
  ...descriptionMetadata(SCHEDULE_DESCRIPTION),
  ...canonicalMetadata("/schedule"),
};

// 試合のある日の一覧は、データがビルド時に固まるので一度だけ作る
let cachedMatchDates: string[] | undefined;

/**
 * 日程・結果（spec 4 章「日程・結果 `/schedule`」。AC145）。
 * 「今日」が日ごとに変わるのでリクエストごとに描く。選んでいる日は `?date=YYYY-MM-DD`
 */
export default async function Home({ searchParams }: PageProps<"/schedule">) {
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
    />
  );
}
