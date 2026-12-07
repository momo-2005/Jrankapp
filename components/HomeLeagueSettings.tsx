"use client";

import { useId, useSyncExternalStore } from "react";
import { DEFAULT_HOME_LEAGUE, homeLeagueCookie, readHomeLeague } from "@/lib/homeLeague";
import { SEASON } from "@/lib/config";
import { categoriesOf } from "@/lib/seasons";
import type { Category } from "@/lib/types";

// 選び直したときに読み直す（Cookie には変わったことを知らせる仕組みが無いので、自分で知らせる）
const listeners = new Set<() => void>();
function subscribe(onChange: () => void) {
  listeners.add(onChange);
  return () => {
    listeners.delete(onChange);
  };
}

/** Cookie に書いて、読み直しを知らせる（部品の外に置く。描画の中でブラウザの値を書き換えないように） */
function saveHomeLeague(league: Category) {
  document.cookie = homeLeagueCookie(league, window.location.protocol === "https:");
  for (const listener of listeners) listener();
}

/**
 * 設定ページの「最初に開くリーグ」（spec 4 章「設定ページ」。AC146）。
 * 選ぶとすぐに Cookie に書き、トップページ `/` を開いたときの行き先になる（AC144）
 */
export function HomeLeagueSettings() {
  // サーバーでは Cookie を読まずに「J1」で描く
  const league = useSyncExternalStore(subscribe, () => readHomeLeague(document.cookie), () => DEFAULT_HOME_LEAGUE);
  const headingId = useId();
  const noteId = useId();

  return (
    <div className="settings-group">
      <h2 id={headingId}>最初に開くリーグ</h2>
      <div role="radiogroup" aria-labelledby={headingId} aria-describedby={noteId} className="settings-options">
        {categoriesOf(SEASON).map((category) => (
          <label key={category} className="settings-option">
            <input type="radio" name="home-league" value={category} checked={league === category} onChange={() => saveHomeLeague(category)} />
            <span>{category.toUpperCase()}</span>
          </label>
        ))}
      </div>
      <p id={noteId} className="settings-note">
        サイト名（TableTrace）を押したときや、トップページを開いたときに表示するリーグです。
      </p>
    </div>
  );
}
