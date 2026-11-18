// 条件別の成績（spec 5.9 / 4 章 画面 3「条件別の成績」）
import type { Match, SeasonData } from "./types";

export type SituationRecord = { played: number; won: number; drawn: number; lost: number; points: number };

export type SituationalRecord = {
  /** 中3日以下 / 中4〜6日 / 中7日以上（1 試合目は数えない） */
  rest: { short: SituationRecord; mid: SituationRecord; long: SituationRecord };
  /** 平日（月〜金）/ 土日 */
  day: { weekday: SituationRecord; weekend: SituationRecord };
  /** デーゲーム（17:00 より前）/ ナイトゲーム（17:00 以降） */
  time: { day: SituationRecord; night: SituationRecord };
};

const JST_OFFSET_MS = 9 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;
const NIGHT_FROM_HOUR = 17;

/** 日本時間の暦日・曜日（0＝日）・時。実行環境のタイムゾーンに左右されない */
function jst(kickoff: string) {
  const shifted = Date.parse(kickoff) + JST_OFFSET_MS;
  const d = new Date(shifted);
  return { dayNumber: Math.floor(shifted / DAY_MS), weekday: d.getUTCDay(), hour: d.getUTCHours() };
}

const empty = (): SituationRecord => ({ played: 0, won: 0, drawn: 0, lost: 0, points: 0 });

function add(record: SituationRecord, scored: number, conceded: number) {
  record.played += 1;
  if (scored > conceded) {
    record.won += 1;
    record.points += 3;
  } else if (scored === conceded) {
    record.drawn += 1;
    record.points += 1;
  } else {
    record.lost += 1;
  }
}

const byKickoff = (a: Match, b: Match) =>
  Date.parse(a.kickoff) - Date.parse(b.kickoff) || (a.matchId < b.matchId ? -1 : a.matchId > b.matchId ? 1 : 0);

/** 対象（自クラブの finished の試合）が 0 試合なら null */
export function computeSituationalRecord(data: SeasonData, clubId: string): SituationalRecord | null {
  const own = data.matches
    .filter(
      (m) =>
        m.status === "finished" &&
        m.homeScore !== null &&
        m.awayScore !== null &&
        (m.homeClubId === clubId || m.awayClubId === clubId),
    )
    .sort(byKickoff);
  if (own.length === 0) return null;

  const result: SituationalRecord = {
    rest: { short: empty(), mid: empty(), long: empty() },
    day: { weekday: empty(), weekend: empty() },
    time: { day: empty(), night: empty() },
  };
  let previousDay: number | null = null;
  for (const m of own) {
    const isHome = m.homeClubId === clubId;
    const [scored, conceded] = isHome ? [m.homeScore!, m.awayScore!] : [m.awayScore!, m.homeScore!];
    const { dayNumber, weekday, hour } = jst(m.kickoff);
    if (previousDay !== null) {
      const rest = dayNumber - previousDay - 1;
      add(rest <= 3 ? result.rest.short : rest <= 6 ? result.rest.mid : result.rest.long, scored, conceded);
    }
    previousDay = dayNumber;
    add(weekday === 0 || weekday === 6 ? result.day.weekend : result.day.weekday, scored, conceded);
    add(hour < NIGHT_FROM_HOUR ? result.time.day : result.time.night, scored, conceded);
  }
  return result;
}
