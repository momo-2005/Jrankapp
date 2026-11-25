"use client";

import { CUPS } from "@/lib/cups";
import { cupPath, cupSeasons } from "@/lib/cupView";
import { seasonLabel } from "@/lib/seasons";
import type { CupId } from "@/lib/types";

/** 画面 6 のシーズン選択（新しい順。現行シーズンは「（今季）」付き） */
export function CupSeasonSelect({ cup, season }: { cup: CupId; season: string }) {
  return (
    <label className="season-select">
      <span className="season-select-label">シーズン</span>
      <select value={season} onChange={(e) => window.location.assign(cupPath(cup, e.target.value))}>
        {cupSeasons(cup).map((s) => (
          <option key={s} value={s}>
            {s === CUPS[cup].currentSeason ? `${seasonLabel(s)}（今季）` : seasonLabel(s)}
          </option>
        ))}
      </select>
    </label>
  );
}
