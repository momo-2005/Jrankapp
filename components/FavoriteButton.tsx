"use client";

import { useFavorites } from "@/lib/favorites";

/** お気に入りの登録・解除（spec 4 章「全画面共通：お気に入りクラブ」）。入口は画面 3 だけ */
export function FavoriteButton({ clubId, clubName }: { clubId: string; clubName: string }) {
  const { favorites, toggle } = useFavorites();
  const on = favorites.has(clubId);
  return (
    <button
      type="button"
      className="favorite-button"
      aria-pressed={on}
      aria-label={`${clubName}をお気に入り`}
      title={on ? "お気に入りから外す" : "お気に入りに追加"}
      onClick={() => toggle(clubId)}
    >
      {on ? "★" : "☆"}
    </button>
  );
}
