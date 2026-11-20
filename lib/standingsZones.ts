import { STANDINGS_ZONES } from "./config";
import type { Category } from "./types";

export type ZoneKind =
  | "acl"
  | "acle"
  | "acl2"
  | "promotion"
  | "playoff"
  | "playoffRelegation"
  | "relegation";
export type StandingsZone = {
  /** 種類。線・背景・凡例の色は種類ごと（CSS の --zone-*） */
  kind: ZoneKind;
  /** 凡例の文（例「自動昇格圏：1〜2位」） */
  label: string;
  /** この順位の行の下に線を引く */
  lineAfterRank: number;
  /** 圏の範囲（この順位の行の背景を塗る） */
  from: number;
  to: number;
};

const rangeLabel = (from: number, to: number) => (from === to ? `${from}位` : `${from}〜${to}位`);

/** その順位が入る圏。どの圏にも入らなければ undefined */
export function zoneOfRank(zones: readonly StandingsZone[], rank: number): StandingsZone | undefined {
  return zones.find((z) => z.from <= rank && rank <= z.to);
}

/**
 * 順位表の境目の線・圏の範囲と凡例（spec 4 章 画面 2「境目の線」）。上の区切りから順に返す。
 * 区切りが無い・表に収まらない（クラブ数より後ろ）ものは返さない
 */
export function standingsZones(
  season: string,
  category: Category,
  clubCount: number,
): StandingsZone[] {
  const config = STANDINGS_ZONES[season]?.[category];
  if (!config || clubCount === 0) return [];
  const { acl, acle: e, acl2: f, promotion: a, playoff: b, playoffRelegation: c, relegation: d } = config;
  const zones: StandingsZone[] = [];
  // ACL の圏（J1 だけ）。上の区切りから順に並べるので先に入れる
  if (acl !== undefined) {
    zones.push({ kind: "acl", label: `ACL圏：${rangeLabel(1, acl)}`, lineAfterRank: acl, from: 1, to: acl });
  }
  if (e !== undefined) {
    zones.push({ kind: "acle", label: `ACLE圏：${rangeLabel(1, e)}`, lineAfterRank: e, from: 1, to: e });
  }
  if (f !== undefined) {
    const from = (e ?? 0) + 1;
    zones.push({ kind: "acl2", label: `ACL2圏：${rangeLabel(from, f)}`, lineAfterRank: f, from, to: f });
  }
  if (a !== undefined) {
    zones.push({ kind: "promotion", label: `自動昇格圏：${rangeLabel(1, a)}`, lineAfterRank: a, from: 1, to: a });
  }
  if (b !== undefined) {
    const from = (a ?? 0) + 1;
    zones.push({ kind: "playoff", label: `昇格プレーオフ圏：${rangeLabel(from, b)}`, lineAfterRank: b, from, to: b });
  }
  if (c !== undefined) {
    const to = (d ?? clubCount + 1) - 1;
    zones.push({
      kind: "playoffRelegation",
      label: `入れ替え戦圏：${rangeLabel(c, to)}`,
      lineAfterRank: c - 1,
      from: c,
      to,
    });
  }
  if (d !== undefined) {
    zones.push({
      kind: "relegation",
      label: `降格圏：${rangeLabel(d, clubCount)}`,
      lineAfterRank: d - 1,
      from: d,
      to: clubCount,
    });
  }
  // 最下位の下・1 位の上には線を引かない（表の外の区切りは意味が無い）
  return zones.filter((z) => z.lineAfterRank >= 1 && z.lineAfterRank < clubCount);
}
