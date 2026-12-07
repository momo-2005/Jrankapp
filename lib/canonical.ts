import type { Metadata } from "next";

/**
 * 正規の URL（spec 4 章「全画面共通：検索エンジン向けの情報」。AC140）。
 * クエリを除いたそのページのパスを渡す。layout の metadataBase で絶対 URL になる
 */
export function canonicalMetadata(path: string): Pick<Metadata, "alternates"> {
  return { alternates: { canonical: path } };
}
