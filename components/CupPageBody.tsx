import Link from "next/link";
import { formatUpdatedAt } from "@/lib/clubDetail";
import { CUPS } from "@/lib/cups";
import { cupRounds, cupTabHref, cupTeamView } from "@/lib/cupView";
import { seasonLabel } from "@/lib/seasons";
import { CUP_IDS, type ClubEntry, type CupData } from "@/lib/types";
import { CompareSidebarLayout } from "./CompareSidebarLayout";
import { CupRoundList, type CupRoundRows } from "./CupRoundList";
import { CupSeasonSelect } from "./CupSeasonSelect";

/** 画面 6：大会ページ（spec 4 章 画面 6）。現行シーズンと過去シーズンで共通 */
export function CupPageBody({ data, clubs }: { data: CupData; clubs: readonly ClubEntry[] }) {
  const clubsById = new Map(clubs.map((c) => [c.clubId, c]));
  const teams = new Map(data.teams.map((t) => [t.teamId, t]));
  const rounds: CupRoundRows = cupRounds(data).map((r) => ({
    ...r,
    matches: r.matches.map((m) => ({
      ...m,
      home: cupTeamView(teams.get(m.homeTeamId), m.homeTeamId, clubsById),
      away: cupTeamView(teams.get(m.awayTeamId), m.awayTeamId, clubsById),
    })),
  }));

  return (
    <CompareSidebarLayout compareCurrent={false} cupsCurrent>
      <div className="page-head">
        <h1>
          {CUPS[data.cup].label} {seasonLabel(data.season)}
        </h1>
        <CupSeasonSelect cup={data.cup} season={data.season} />
      </div>
      <nav className="tabs" aria-label="大会">
        {CUP_IDS.map((cup) => (
          <Link key={cup} href={cupTabHref(cup, data.season)} className="tab" aria-current={cup === data.cup ? "page" : undefined}>
            {CUPS[cup].label}
          </Link>
        ))}
      </nav>
      <p className="updated-at">最終更新：{formatUpdatedAt(data.updatedAt)}</p>
      <CupRoundList rounds={rounds} />
    </CompareSidebarLayout>
  );
}
