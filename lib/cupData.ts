// data/cups/*.json はビルド時に取り込む（更新ジョブの push → 再デプロイで反映される。spec 5.11・5.12）
import clubs from "@/data/clubs.json";
import emperors from "@/data/cups/emperors.json";
import levain from "@/data/cups/levain.json";
import acle from "@/data/cups/acle.json";
import acl2 from "@/data/cups/acl2.json";
import p2025emperors from "@/data/cups/seasons/2025/emperors.json";
import p2022levain from "@/data/cups/seasons/2022/levain.json";
import p2023levain from "@/data/cups/seasons/2023/levain.json";
import p2024levain from "@/data/cups/seasons/2024/levain.json";
import p2025levain from "@/data/cups/seasons/2025/levain.json";
import p2024acle from "@/data/cups/seasons/2024-2025/acle.json";
import p2025acle from "@/data/cups/seasons/2025-2026/acle.json";
import p2024acl2 from "@/data/cups/seasons/2024-2025/acl2.json";
import p2025acl2 from "@/data/cups/seasons/2025-2026/acl2.json";
import { CUPS } from "./cups";
import { clubCupRows, cupSeasonsForLeague, type ClubCupRow } from "./cupView";
import { clubPath } from "./seasons";
import { CUP_IDS, type ClubEntry, type CupData, type CupId, type SeasonData } from "./types";

const CURRENT: Record<CupId, unknown> = { emperors, levain, acle, acl2 };

const PAST: Record<CupId, Record<string, unknown>> = {
  emperors: { "2025": p2025emperors },
  levain: { "2022": p2022levain, "2023": p2023levain, "2024": p2024levain, "2025": p2025levain },
  acle: { "2024-2025": p2024acle, "2025-2026": p2025acle },
  acl2: { "2024-2025": p2024acl2, "2025-2026": p2025acl2 },
};

/** その大会・シーズンのデータ。無いものは undefined */
export function getCupData(cup: CupId, season: string): CupData | undefined {
  if (season === CUPS[cup].currentSeason) return CURRENT[cup] as CupData;
  return Object.hasOwn(PAST[cup], season) ? (PAST[cup][season] as CupData) : undefined;
}

/** サイトにある全大会・全シーズンのデータ */
export function getAllCupData(): CupData[] {
  return CUP_IDS.flatMap((cup) =>
    [CUPS[cup].currentSeason, ...CUPS[cup].pastSeasons].flatMap((season) => getCupData(cup, season) ?? []),
  );
}

/** data/clubs.json（カップ戦の J クラブの名前・色・リンク先に使う） */
export function getClubEntries(): ClubEntry[] {
  return clubs as unknown as ClubEntry[];
}

/**
 * 画面 3「カップ戦」の行（spec 4 章 画面 3）。見ているリーグのシーズンに対応するカップ戦のうち、このクラブの試合。
 * leagueSeasons は同じリーグのシーズンの全カテゴリ（対戦相手の画面 3 へのリンク先に使う）
 */
export function clubCupRowsFor(leagueSeason: string, clubId: string, leagueSeasons: readonly SeasonData[]): ClubCupRow[] {
  const cups = cupSeasonsForLeague(leagueSeason).flatMap(({ cup, season }) => getCupData(cup, season) ?? []);
  const clubs = new Map(getClubEntries().map((c) => [c.clubId, c]));
  const leagueClubs = new Map(
    leagueSeasons
      .filter((d) => d.season === leagueSeason)
      .flatMap((d) => d.clubs.map((c) => [c.clubId, clubPath(d.season, d.category, c.clubId)] as const)),
  );
  return clubCupRows(cups, clubId, clubs, leagueClubs);
}
