// カップ戦の正規化とバリデーション（spec 5.11-3・5.11-5、6 章 CupData）
// TheSportsDB の形式は thesportsdb.ts とこのファイルの中に閉じ込める
import type { ClubEntry, CupData, CupMatch, CupTeam, DecidedBy } from "../types";
import { toKickoff, toScore, toStatus, type TsdbEvent } from "./thesportsdb";

/** finished の試合の決まり方（spec 5.11-3）。finished 以外は null */
function toDecidedBy(strStatus: string | null | undefined): DecidedBy {
  if (strStatus === "AET") return "extraTime";
  if (strStatus === "PEN") return "penalties";
  return "regular";
}

/**
 * TheSportsDB の 1 試合を CupMatch に変換する。
 * 状態・日時・スコアはリーグ戦（normalizeEvent）と同じ規則。round は intRound をそのまま持つ。
 * 値の妥当性は validateCup に任せる。
 */
export function normalizeCupEvent(event: TsdbEvent, warn: (message: string) => void): CupMatch {
  const status = toStatus(event.strStatus, event.strPostponed, warn);
  const finished = status === "finished";
  return {
    matchId: event.idEvent ?? "",
    // Number(null) や Number("") は 0（有効なラウンド）になるので、欠けているときは NaN にして validateCup で落とす
    round: event.intRound === null || event.intRound === undefined || event.intRound === "" ? NaN : Number(event.intRound),
    kickoff: toKickoff(event.strTimestamp),
    homeTeamId: event.idHomeTeam ?? "",
    awayTeamId: event.idAwayTeam ?? "",
    status,
    homeScore: finished ? toScore(event.intHomeScore) : null,
    awayScore: finished ? toScore(event.intAwayScore) : null,
    decidedBy: finished ? toDecidedBy(event.strStatus) : null,
  };
}

/**
 * 試合に出てくるチームの一覧を作る（spec 5.11-3・5.11-4）。
 * - clubs.json に同じ sourceTeamId があればその clubId を付ける。無くても失敗にしない
 * - 同じ idTeam の名前が試合によって違うときは、キックオフの遅い試合の名前を使う
 * - matches に出てくるチームだけを teamId の昇順で返す
 * events は今回取得した試合、previous は保存済みのチーム（今回取得していない試合の名前の出どころ）
 */
export function buildCupTeams(
  matches: readonly CupMatch[],
  events: readonly TsdbEvent[],
  clubs: readonly ClubEntry[],
  previous: readonly CupTeam[] = [],
): CupTeam[] {
  const clubIdBySource = new Map(clubs.map((c) => [c.sourceTeamId, c.clubId]));

  // 名前の候補：まず保存済みの名前、次に今回の取得結果をキックオフの早い順に上書きする
  const names = new Map(previous.map((t) => [t.teamId, t.name]));
  const kickoffMs = (e: TsdbEvent) => Date.parse(toKickoff(e.strTimestamp)) || 0;
  const sorted = [...events].sort((a, b) => kickoffMs(a) - kickoffMs(b));
  for (const e of sorted) {
    for (const [id, name] of [
      [e.idHomeTeam, e.strHomeTeam],
      [e.idAwayTeam, e.strAwayTeam],
    ]) {
      if (id && name) names.set(id, name);
    }
  }

  const appearing = new Set(matches.flatMap((m) => [m.homeTeamId, m.awayTeamId]));
  return [...appearing]
    .filter((id) => id !== "")
    .sort((a, b) => a.localeCompare(b))
    .map((teamId) => {
      const team: CupTeam = { teamId, name: names.get(teamId) ?? "" };
      const clubId = clubIdBySource.get(teamId);
      if (clubId) team.clubId = clubId;
      return team;
    });
}

const isScore = (v: number | null) => v !== null && Number.isInteger(v) && v >= 0;

/** spec 6 章 CupData の制約を満たしているか。違反のメッセージを返す（空なら妥当） */
export function validateCup(data: CupData): string[] {
  const errors: string[] = [];

  const teamIds = new Set<string>();
  for (const team of data.teams) {
    if (!team.teamId) errors.push("teamId が空のチームがあります");
    if (teamIds.has(team.teamId)) errors.push(`teamId が重複しています: ${team.teamId}`);
    if (!team.name) errors.push(`チーム ${team.teamId} の name が空です`);
    teamIds.add(team.teamId);
  }

  const matchIds = new Set<string>();
  for (const m of data.matches) {
    const where = `試合 ${m.matchId || "(matchId なし)"}`;
    if (!m.matchId) errors.push(`${where}: matchId がありません`);
    else if (matchIds.has(m.matchId)) errors.push(`${where}: matchId が重複しています`);
    matchIds.add(m.matchId);

    if (!Number.isInteger(m.round) || m.round < 0) errors.push(`${where}: round が不正です (${m.round})`);
    if (Number.isNaN(Date.parse(m.kickoff))) errors.push(`${where}: kickoff が不正です`);
    for (const id of [m.homeTeamId, m.awayTeamId]) {
      if (!teamIds.has(id)) errors.push(`${where}: teams に無いチームです (${id || "(空)"})`);
    }
    if (m.homeTeamId === m.awayTeamId) errors.push(`${where}: ホームとアウェイが同じチームです`);
    if (m.status === "finished") {
      if (!isScore(m.homeScore) || !isScore(m.awayScore)) {
        errors.push(`${where}: finished なのにスコアがありません`);
      }
      if (m.decidedBy === null) errors.push(`${where}: finished なのに decidedBy がありません`);
    } else {
      if (m.homeScore !== null || m.awayScore !== null) errors.push(`${where}: ${m.status} なのにスコアがあります`);
      if (m.decidedBy !== null) errors.push(`${where}: ${m.status} なのに decidedBy があります`);
    }
  }
  return errors;
}
