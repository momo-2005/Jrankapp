"use client";

import { createContext } from "react";

/**
 * そのページの CSV のボタン（spec「全画面共通：スマホの画面」の「…」メニュー。AC171）。
 * 760px 未満では、見出しの行の「…」の一覧にこのボタンを並べる。押せない条件・押したときの動きは中身の下のボタンと同じ
 */
export type PageCsv = { label: string; disabled: boolean; download: () => void };

/** 推移グラフ・順位表のページで CategoryView が渡す（見出しの行はサーバーで作られて CategoryView の中に置かれるため） */
export const PageCsvContext = createContext<PageCsv | null>(null);
