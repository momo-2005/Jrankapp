// TheSportsDB API v1 の形式はこのファイルの中に閉じ込める（spec 5.1-2-3）
import type { Club, Match, MatchStatus } from "../types";

export const DEFAULT_KEY = "123";

/** eventsround.php が返す 1 試合のうち、使う項目だけ */
export type TsdbEvent = {
  idEvent?: string | null;
  intRound?: string | null;
  strTimestamp?: string | null;
  idHomeTeam?: string | null;
  idAwayTeam?: string | null;
  strHomeTeam?: string | null;
  strAwayTeam?: string | null;
  intHomeScore?: string | null;
  intAwayScore?: string | null;
  strStatus?: string | null;
  strPostponed?: string | null;
};

export class IngestError extends Error {}

/** HTTP 429。retryAfterSec は Retry-After ヘッダーの秒数（無い・読めないときは null） */
export class RateLimitError extends IngestError {
  constructor(
    message: string,
    readonly retryAfterSec: number | null,
  ) {
    super(message);
  }
}

export type FetchLike = (url: string) => Promise<{
  ok: boolean;
  status: number;
  headers?: { get(name: string): string | null };
  text(): Promise<string>;
}>;

export function roundUrl(key: string, leagueId: string, round: number, season: string): string {
  const params = new URLSearchParams({ id: leagueId, r: String(round), s: season });
  return `https://www.thesportsdb.com/api/v1/json/${encodeURIComponent(key)}/eventsround.php?${params}`;
}

export function teamUrl(key: string, sourceTeamId: string): string {
  const params = new URLSearchParams({ id: sourceTeamId });
  return `https://www.thesportsdb.com/api/v1/json/${encodeURIComponent(key)}/lookupteam.php?${params}`;
}

/** 取得して JSON として読む。label はエラーメッセージ用（例「第3節」） */
async function fetchJson(fetchImpl: FetchLike, url: string, label: string): Promise<unknown> {
  const res = await fetchImpl(url);
  const body = await res.text();
  if (res.status === 429) {
    const header = res.headers?.get("retry-after");
    const seconds = header !== null && header !== undefined && /^\d+$/.test(header.trim()) ? Number(header) : null;
    throw new RateLimitError(`${label}の取得がレート制限されました（HTTP 429）`, seconds);
  }
  if (!res.ok) {
    throw new IngestError(`${label}の取得に失敗しました（HTTP ${res.status}）`);
  }
  try {
    return JSON.parse(body);
  } catch {
    // Cloudflare の一時ブロック（error code: 1015）などは JSON でない本文で返る
    throw new IngestError(`${label}の応答が JSON ではありません: ${body.slice(0, 60)}`);
  }
}

/** 1 節分の試合を取得する。events が null（日程未公開）なら空配列 */
export async function fetchRound(
  fetchImpl: FetchLike,
  key: string,
  leagueId: string,
  round: number,
  season: string,
): Promise<TsdbEvent[]> {
  const json = await fetchJson(fetchImpl, roundUrl(key, leagueId, round, season), `第${round}節`);
  const events = (json as { events?: unknown } | null)?.events;
  if (events === null || events === undefined) return [];
  if (!Array.isArray(events)) {
    throw new IngestError(`第${round}節の応答の events が配列ではありません`);
  }
  return events as TsdbEvent[];
}

/**
 * 1 クラブの strBadge を取得する（spec 5.3-2）。エンブレムが無ければ null。
 * teams が無い・別のクラブが返ったときは取得の失敗にする
 */
export async function fetchTeamBadge(fetchImpl: FetchLike, key: string, sourceTeamId: string): Promise<string | null> {
  const label = `クラブ ${sourceTeamId} `;
  const json = await fetchJson(fetchImpl, teamUrl(key, sourceTeamId), label);
  const teams = (json as { teams?: unknown } | null)?.teams;
  const team = Array.isArray(teams) ? (teams[0] as { idTeam?: unknown; strBadge?: unknown } | undefined) : undefined;
  if (!team) throw new IngestError(`${label}の応答に teams がありません`);
  if (team.idTeam !== sourceTeamId) {
    throw new IngestError(`${label}の応答が別のクラブです (idTeam=${String(team.idTeam)})`);
  }
  return typeof team.strBadge === "string" && team.strBadge !== "" ? team.strBadge : null;
}

// spec 5.1-2-3 の状態の対応表
const FINISHED = new Set(["FT", "AET", "PEN", "AWD", "WO"]);
const POSTPONED = new Set(["PST", "CANC", "ABD"]);
const SCHEDULED = new Set(["TBD", "NS", "1H", "HT", "2H", "ET", "BT", "P", "SUSP", "INT"]);

export function toStatus(
  strStatus: string | null | undefined,
  strPostponed: string | null | undefined,
  warn: (message: string) => void,
): MatchStatus {
  if (strPostponed === "yes") return "postponed";
  const status = strStatus ?? "";
  if (FINISHED.has(status)) return "finished";
  if (POSTPONED.has(status)) return "postponed";
  if (!SCHEDULED.has(status)) warn(`未知の strStatus "${status}" を scheduled として扱います`);
  return "scheduled";
}

function toScore(value: string | null | undefined): number | null {
  if (value === null || value === undefined || value === "") return null;
  const n = Number(value);
  return Number.isInteger(n) ? n : NaN;
}

/** タイムゾーン無しの strTimestamp は UTC（spec 5.1-2-3） */
function toKickoff(value: string | null | undefined): string {
  if (!value) return "";
  return /(Z|[+-]\d{2}:?\d{2})$/.test(value) ? value : `${value}Z`;
}

/**
 * TheSportsDB の 1 試合を Match に変換する。
 * 値の妥当性（クラブの存在、スコアの有無など）はここでは判定せず、validateSeason に任せる。
 */
export function normalizeEvent(
  event: TsdbEvent,
  clubsBySourceId: ReadonlyMap<string, Club>,
  warn: (message: string) => void,
): Match {
  const status = toStatus(event.strStatus, event.strPostponed, warn);
  const finished = status === "finished";
  return {
    matchId: event.idEvent ?? "",
    round: Number(event.intRound),
    kickoff: toKickoff(event.strTimestamp),
    homeClubId: clubsBySourceId.get(event.idHomeTeam ?? "")?.clubId ?? `unknown:${event.idHomeTeam}`,
    awayClubId: clubsBySourceId.get(event.idAwayTeam ?? "")?.clubId ?? `unknown:${event.idAwayTeam}`,
    status,
    homeScore: finished ? toScore(event.intHomeScore) : null,
    awayScore: finished ? toScore(event.intAwayScore) : null,
  };
}
