// data/{category}.json はビルド時に取り込む（更新ジョブの push → 再デプロイで反映される）
import j1 from "@/data/j1.json";
import j2 from "@/data/j2.json";
import j3 from "@/data/j3.json";
// 過去シーズン（spec 5.4 の fetch-season で書き出したもの）
import s2025j1 from "@/data/seasons/2025/j1.json";
import s2025j2 from "@/data/seasons/2025/j2.json";
import s2025j3 from "@/data/seasons/2025/j3.json";
import s2024j1 from "@/data/seasons/2024/j1.json";
import s2024j2 from "@/data/seasons/2024/j2.json";
import s2024j3 from "@/data/seasons/2024/j3.json";
import s2023j1 from "@/data/seasons/2023/j1.json";
import s2023j2 from "@/data/seasons/2023/j2.json";
import s2023j3 from "@/data/seasons/2023/j3.json";
import s2022j1 from "@/data/seasons/2022/j1.json";
import s2022j2 from "@/data/seasons/2022/j2.json";
import s2022j3 from "@/data/seasons/2022/j3.json";
import s2021j1 from "@/data/seasons/2021/j1.json";
import s2021j2 from "@/data/seasons/2021/j2.json";
import s2021j3 from "@/data/seasons/2021/j3.json";
import s2020j1 from "@/data/seasons/2020/j1.json";
import s2020j2 from "@/data/seasons/2020/j2.json";
import { SEASON } from "./config";
import { CATEGORIES, type Category, type Club, type SeasonData } from "./types";

const PAST: Record<string, Partial<Record<Category, unknown>>> = {
  "2025": { j1: s2025j1, j2: s2025j2, j3: s2025j3 },
  "2024": { j1: s2024j1, j2: s2024j2, j3: s2024j3 },
  "2023": { j1: s2023j1, j2: s2023j2, j3: s2023j3 },
  "2022": { j1: s2022j1, j2: s2022j2, j3: s2022j3 },
  "2021": { j1: s2021j1, j2: s2021j2, j3: s2021j3 },
  "2020": { j1: s2020j1, j2: s2020j2 },
};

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

/** 過去シーズンのデータ。無いシーズン・カテゴリは undefined */
export function getPastSeason(season: string, category: string): SeasonData | undefined {
  if (!Object.hasOwn(PAST, season) || !isCategory(category)) return undefined;
  return PAST[season][category] as SeasonData | undefined;
}

/** 現行・過去を問わずシーズンのデータ。無ければ undefined */
export function getAnySeason(season: string, category: string): SeasonData | undefined {
  if (season === SEASON) return isCategory(category) ? getSeason(category) : undefined;
  return getPastSeason(season, category);
}

/** そのカテゴリの過去シーズンのうち、データのあるもの（新しい順） */
export function getPastSeasonsOf(category: Category): SeasonData[] {
  return Object.keys(PAST)
    .sort()
    .reverse()
    .flatMap((season) => getPastSeason(season, category) ?? []);
}

/** サイトにある全シーズン・全カテゴリのデータ（現行シーズンも含む） */
export function getAllSeasons(): SeasonData[] {
  return [
    ...CATEGORIES.map(getSeason),
    ...Object.keys(PAST).flatMap((season) => CATEGORIES.flatMap((category) => getPastSeason(season, category) ?? [])),
  ];
}
