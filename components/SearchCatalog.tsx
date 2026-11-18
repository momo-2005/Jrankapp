"use client";

import { createContext, useContext, type ReactNode } from "react";
import type { SearchClub } from "@/lib/clubSearch";

// クラブ検索の候補（spec 4 章「全画面共通：クラブ検索」）。サーバー側で作った一覧をブラウザへ配る

const SearchCatalogContext = createContext<readonly SearchClub[]>([]);

export function SearchCatalogProvider({ catalog, children }: { catalog: readonly SearchClub[]; children: ReactNode }) {
  return <SearchCatalogContext.Provider value={catalog}>{children}</SearchCatalogContext.Provider>;
}

export const useSearchCatalog = () => useContext(SearchCatalogContext);
