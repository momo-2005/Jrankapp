import { connection } from "next/server";
import { HomeView } from "@/components/HomeView";
import { getSeason } from "@/lib/data";
import { homeClubSummaries } from "@/lib/home";
import { CATEGORIES } from "@/lib/types";

/** トップページ（spec 4 章「トップページ `/`（ホームページ）」）。「今日」が日ごとに変わるのでリクエストごとに描く */
export default async function Home() {
  await connection();
  const seasons = CATEGORIES.map(getSeason);
  return <HomeView now={new Date()} seasons={seasons} summaries={homeClubSummaries(seasons)} />;
}
