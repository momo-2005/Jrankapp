import { HomeRedirect } from "@/components/HomeRedirect";
import { getSeason } from "@/lib/data";
import type { Category } from "@/lib/types";

const CATEGORIES: Category[] = ["j1", "j2", "j3"];

/** トップページ（spec 4 章「トップページ」）。行き先はお気に入りを読めるブラウザで決める */
export default function Home() {
  const currentCategories: Record<string, Category> = {};
  for (const category of CATEGORIES) {
    for (const club of getSeason(category).clubs) currentCategories[club.clubId] = category;
  }
  return <HomeRedirect currentCategories={currentCategories} />;
}
