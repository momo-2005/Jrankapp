"use client";

import Link from "next/link";
import { comparePath } from "@/lib/compare";
import { downloadCsv, matchesCsv } from "@/lib/csv";
import type { SeasonData } from "@/lib/types";
import { ShareButton } from "./ShareButton";

/** 画面 3 の共有・ダウンロード・比較への入口（spec 4 章 画面 3） */
export function ClubActions({ data, clubId }: { data: SeasonData; clubId: string }) {
  return (
    <div className="page-actions">
      <ShareButton />
      <button type="button" className="action-button" onClick={() => downloadCsv(matchesCsv(data, clubId))}>
        試合一覧 CSV
      </button>
      <Link href={comparePath([{ season: data.season, category: data.category, clubId }])}>比較に追加</Link>
    </div>
  );
}
