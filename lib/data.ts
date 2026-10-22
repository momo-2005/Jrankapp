// data/{category}.json はビルド時に取り込む（更新ジョブの push → 再デプロイで反映される）
import j1 from "@/data/j1.json";
import j2 from "@/data/j2.json";
import j3 from "@/data/j3.json";
import { CATEGORIES, type Category, type Club, type SeasonData } from "./types";

const SEASONS: Record<Category, SeasonData> = {
  j1: j1 as unknown as SeasonData,
  j2: j2 as unknown as SeasonData,
  j3: j3 as unknown as SeasonData,
};

export function isCategory(value: string): value is Category {
  return (CATEGORIES as readonly string[]).includes(value);
}

export function getSeason(category: Category): SeasonData {
  return SEASONS[category];
}

export function findClub(data: SeasonData, clubId: string): Club | undefined {
  return data.clubs.find((club) => club.clubId === clubId);
}
