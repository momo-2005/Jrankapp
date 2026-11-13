# Figma → コード 連携ルール（Design System Rules）

このドキュメントは、Figma MCP で受け取ったデザインを **Jrankapp** のコードへ落とし込むときの
規約をまとめたものです。Figma のノードを実装する前に必ずここを読み、**既存のトークン・クラス・
コンポーネントを再利用**してください。新しい色・余白・角丸・コンポーネントを勝手に増やさないこと。

> 北極星は `docs/spec.md`。見た目の最終判断は spec と本ドキュメントに従います。
> Figma の生の px / HEX をそのまま貼らず、必ず下記のトークン（CSS 変数）へ写し替えてください。

---

## 0. 技術スタック（最重要）

| 項目 | 採用 | 備考 |
| --- | --- | --- |
| フレームワーク | **Next.js 16.4** App Router | `app/` ディレクトリ。`node_modules/next/dist/docs/` を読んでから書く（CLAUDE.md） |
| UI | **React 19.3** | Server Components が既定。インタラクションのある物だけ `"use client"` |
| 言語 | **TypeScript 5**（strict） | パスエイリアス `@/*` → リポジトリ root |
| スタイル | **プレーン CSS 1 枚**（`app/globals.css`）＋ CSS 変数 | **Tailwind なし / CSS Modules なし / styled-components なし / UI ライブラリなし** |
| グラフ | **Recharts 3**（`"use client"`） | 折れ線・散布図。色は CSS 変数で制御 |
| テスト | **Vitest + Testing Library + jsdom** | `tests/` |
| ビルド | Next.js（Turbopack / 既定） | バンドラ設定は触らない |

**やってはいけないこと**：Tailwind・CSS-in-JS・UI キットの導入提案、インラインの生 HEX/px、
新規 CSS ファイルの追加（グローバル 1 枚に集約する方針）。

---

## 1. デザイントークン（Design Tokens）

### 定義場所

- **全ソース**：`app/globals.css` の `:root`（ライト）と `@media (prefers-color-scheme: dark) :root`（ダーク）。
- トークンは **CSS カスタムプロパティ**（`--bg` など）で、値は HEX か `rgb()`。
- ライト/ダークは **OS 設定に追従**（`color-scheme: light dark`）。JS のテーマ切替は無い。
- Figma の色は必ずこの変数へマップする。マッチする変数が無い色は**安易に追加せず**、まず近い既存変数を使えないか検討する。

### カラートークン一覧

| 変数 | ライト | ダーク | 用途 |
| --- | --- | --- | --- |
| `--bg` | `#fafafa` | `#09090b` | ページ背景 |
| `--surface` | `#ffffff` | `#18181b` | カード/表の面 |
| `--surface-muted` | `#f4f4f5` | `#27272a` | タブ地・ホバー面 |
| `--ink` | `#18181b` | `#fafafa` | 本文 |
| `--ink-muted` | `#71717a` | `#a1a1aa` | 補助テキスト・ラベル |
| `--border` | `#e4e4e7` | `#2e2e33` | 枠線 |
| `--grid` | `#f0f0f2` | `#232327` | 表の行区切り・グラフ目盛り |
| `--axis` | `#d4d4d8` | `#52525b` | グラフ軸・無効表示 |
| `--accent` | `#2563eb` | `#60a5fa` | リンク・フォーカス・強調 |
| `--accent-soft` | `#eff4ff` | `#1e293b` | 強調の淡い背景 |
| `--win` / `--draw` / `--loss` | `#15803d` / `#71717a` / `#dc2626` | `#22c55e` / `#71717a` / `#f87171` | 勝/分/負の文字色 |
| `--win-badge` / `--loss-badge` | 固定 `#15803d` / `#dc2626` | 同左（白文字バッジ用に濃い色のまま） | バッジ・勝敗セル背景 |
| `--header-bg` / `--tooltip-bg` / `--shadow` | 半透明 | 半透明 | ヘッダー・ツールチップ・影 |

### 寸法・字体トークン

| 変数 | 値 | 用途 |
| --- | --- | --- |
| `--radius` | `16px` | カード・表の角丸（狭幅時は `12px` に上書き） |
| `--radius-sm` | `8px` | ボタン・入力・タブの子 |
| `--content-width` | `1120px` | 本文の最大幅（`.site-main` 中央寄せ） |
| `font-family`（`:root`） | `system-ui, -apple-system, "Hiragino Sans", "Hiragino Kaku Gothic ProN", "Noto Sans JP", "Yu Gothic UI", Meiryo, sans-serif` | 日本語優先のシステムフォント。**Web フォントは読み込まない** |

- **間隔スケール**：専用トークンは無く、実質 **4px グリッド**（`4 / 6 / 8 / 10 / 12 / 16 / 20 / 24` px）。Figma の余白はこの刻みに丸める。
- **角の丸み**：`--radius`（カード）/ `--radius-sm`（部品）/ `999px`（ピル・丸ボタン・バッジ）の 3 種に集約。
- **変換システムは無い**（Style Dictionary 等なし）。トークンの追加・変更は `globals.css` を直接編集。

### 字の大きさ（実測の tラダー・rem）

`1.75rem`(h1/数値強調) → `1.125rem`(サイトタイトル) → `1rem`(h2) → `0.875rem`(本文既定の小) →
`0.8125rem`(補助) → `0.75rem`(ラベル/キャプション)。**新しいサイズを増やさず**この段から選ぶ。
数字を並べる箇所は `font-variant-numeric: tabular-nums`（`.num` クラス）を付ける。

---

## 2. コンポーネント

### アーキテクチャ

- 置き場所は **`components/`** 直下にフラット（サブフォルダ無し）、1 ファイル 1 コンポーネント、**named export**、ファイル名＝コンポーネント名（PascalCase）。
- **Server Component が既定**。state・effect・ブラウザ API・Recharts を使う物の先頭だけ `"use client"`。
- props は各ファイル内の `type Props = { ... }` で定義。共有データ型は `lib/types.ts`。
- Storybook・コンポーネントドキュメントは**無い**。各コンポーネント冒頭の JSDoc コメントが `spec.md` の該当画面を指す（例：`/** 節別順位表（spec 4 章 画面 2） */`）。

### 代表コンポーネント（Figma の UI はまずこれらに対応づける）

| Figma で言うと | コンポーネント / クラス | メモ |
| --- | --- | --- |
| エンブレム / クラブアイコン | `ClubBadge`（`components/ClubBadge.tsx`） | 画像失敗時は色見本 `.swatch` にフォールバック |
| 順位表 | `StandingsTable` + `.standings` / `table` | `.num` 右寄せ、`.hide-narrow` で狭幅時に列を隠す |
| セグメントタブ | `.tabs` > `.tab`（`role="tablist"`） | カテゴリ/グラフ種別切替 |
| カード（面） | `.progress .standings .next-round .head-to-head .club-summary .club-matches` | `--surface` 面・`--border` 枠・`--radius` |
| 丸ボタン/ピル | `.round-slider button` / `.compare-items li` | `border-radius: 999px` |
| 勝敗バッジ | `.result-badge`（`-win/-draw/-loss`） | `RecentForm` が使用 |
| 折れ線グラフ | `ProgressChart` / `CompareChart`（Recharts） | 線色はクラブカラー変数 |
| 散布図 | `AttackDefenseChart`（Recharts） | 攻撃×守備・4 区画 |
| 空状態 | `.empty` | 破線枠・中央寄せ |

### Code Connect

現時点で Code Connect マッピングは未設定。新規に作る場合は上表の `components/*.tsx` を
Figma コンポーネントに結びつける（`.figma.tsx` を同ディレクトリに置く）。

---

## 3. スタイリング方法（Styling）

### 方法論

- **グローバル CSS + 意味のあるクラス名**（kebab-case、BEM ではなく緩い命名）。CSS Modules も styled-components も使わない。
- セレクタは**クラスか要素**。`.site-main table` のように要素へ直接当てる箇所もある（素の `table/th/td/h1/h2/a/button` にベーススタイルあり）。
- **インラインスタイルは CSS 変数の受け渡しだけ**に使う（値のハードコード禁止）。例：

```tsx
// クラブカラーを CSS 変数として渡し、見た目の切替は CSS 側（ライト/ダーク）に任せる
import { clubColorVars } from "@/lib/color";
<tr style={clubColorVars(club.color)} className="favorite">…</tr>
// clubColorVars(color) => { "--club": color, "--club-dark": darkModeColor(color) }
```

- 状態は **ARIA 属性セレクタ**で表現（CSS クラスのトグルを避ける）：
  `.tab[aria-selected="true"]`、`.favorite-button[aria-pressed="false"]`、`.result-badge` 等。

### グローバルスタイルと順序

- リセットは最小（`* { box-sizing: border-box }`、`html,body` の margin/背景/行間）。
- **詳細度の上書きはファイル末尾に置く**という運用がある（例：`@media (max-width: 639px)` の `th,td` 上書き、ダーク時のクラブカラー差し替え）。追記するときは**意味の近いブロックの近く**か末尾へ。
- `color-mix(in srgb, var(--club) 12%, transparent)` のような最新 CSS を使ってよい（対象ブラウザは新しめ前提）。

### レスポンシブ

- モバイルファーストではなく **max-width ブレークポイント**で上書き。使う値：**`760px` / `640px` / `639px`**。
  - `760px`：2 カラム → 1 カラム（`.progress-body` `.club-charts`）。
  - `640px`：カードの padding/角丸を詰める、試合行のグリッド列を減らす、ツールチップを画面内に収める。
  - `639px`：表で `.hide-narrow` 列を隠し、クラブ名を折り返す。
- 可変幅には `minmax(0, 1fr)` と `clamp`/`max()`（例：ヘッダー padding `max(16px, …)`）。
- 横スクロールが要る表は **`.table-scroll`（`overflow-x:auto`）**で包む。

---

## 4. アイコン / エンブレム / 色見本

- **アイコンフォント・SVG アイコンセットは無い。**UI の記号は**文字**で済ませている：`‹ ›`（スライダー）、`☆`（お気に入り）、`×`（削除）。Figma のアイコンは原則テキスト/擬似要素へ置換を検討。
- クラブの**エンブレムは外部画像**（TheSportsDB、`https://r2.thesportsdb.com/`）。`lib/badge.ts` の `badgeSrc(club, variant)` で URL を解決し、`BADGE_SIZES`（`large:48 / small:20` px）で表示。
  - `next/image` は通さず素の `<img>`（コメントで理由明記）。読み込み失敗時は `ClubBadge` が **色見本 `.swatch`** に差し替える。
- **色見本 `.swatch`**：クラブカラーの丸。背景は `--club`、ダークでは末尾の `@media dark` が `--club-dark` に差し替える。
- 命名規約：画像ファイルの同梱は無く、`clubId`（例 `kashima`）＋外部 URL で参照。ローカル assets は `app/favicon.ico` のみ。

---

## 5. アセット管理

- **ローカル画像/動画のパイプラインは無い**（`public/` ディレクトリ無し、画像最適化設定なし）。
- 取り込みデータは **`data/*.json`**（`clubs.json`・`j1/j2/j3.json`・`data/seasons/<年>/`）。クラブ色やエンブレム URL はここに持つ。更新は `scripts/*`（`update-data` 等）と `lib/ingest/`。
- **OG 画像は動的生成**：`app/og/route.tsx` が `next/og` の `ImageResponse` で生成し、フォントは `lib/ogFont.ts` が供給。OG/SNS 用のビジュアルを足すときはここを拡張する。
- CDN 設定は無し（静的生成＋デプロイ先任せ）。外部画像のオリジンは `lib/badge.ts` の `BADGE_ORIGIN` で固定。

---

## 6. プロジェクト構成

```
app/                         ルーティング（App Router）
  layout.tsx                 ルート。<header>/<main>/<footer> の外枠＋"./globals.css" 読み込み
  globals.css                ★ 全スタイル（トークン＋クラス）
  page.tsx                   / → 既定カテゴリへ
  [category]/                /j1 /j2 /j3（画面1・2）
    clubs/[clubId]/          クラブ詳細（画面3）
    results/                 対戦表（画面5）
  seasons/[season]/[category]/…  過去シーズン（現行は redirect で素の URL へ）
  compare/                   比較（画面4）
  og/route.tsx               OG 画像生成
components/                  表示コンポーネント（フラット・named export・PascalCase）
lib/                         ロジック・データ整形・トークン補助（color.ts / badge.ts / chart.ts …）
data/                        取り込み済み JSON（クラブ色・エンブレム URL・試合）
tests/                       Vitest
docs/spec.md                 ★ 仕様の正本（北極星）
```

- **関心の分離**：見た目＝`components/` + `globals.css`、計算/整形＝`lib/`、正データ＝`data/`。
  画面（ページ）は `app/.../page.tsx` が `lib` で組み立てたデータを `components` へ渡す薄い層。
- 命名：コンポーネント PascalCase、`lib`/ユーティリティは camelCase ファイル、CSS クラスは kebab-case。
- コメントは `spec.md` の章・画面番号を参照する習慣（Figma 実装時も対応画面をコメントに残すと良い）。

---

## 7. Figma を実装するときの手順（チェックリスト）

1. 対象 UI が **既存コンポーネント/クラス**（§2 の表）に当てはまるか先に探す。あれば**再利用**、無ければ最小の新規を `components/` に。
2. 色・余白・角丸・字サイズを **§1 のトークン**へマップ。生の HEX/px を貼らない。該当トークンが無ければ近い既存を使えないか検討し、本当に必要なときだけ `globals.css` の `:root` と dark の**両方**に追加。
3. インタラクション有り → `"use client"`、状態は **ARIA 属性**で表現しスタイルは属性セレクタで。
4. スタイルは **`app/globals.css` に追記**（新規 CSS ファイルを作らない）。詳細度の上書きは末尾側へ。
5. **ライト/ダーク両方**を確認（`prefers-color-scheme`）。クラブカラーを使う要素は `clubColorVars()` 経由で `--club` / `--club-dark` を渡す。
6. レスポンシブは **max-width `760/640/639px`** の既存ブレークで。幅広の表/グラフは `.table-scroll` で包む。
7. アイコンは文字/擬似要素、エンブレムは `ClubBadge` + `badgeSrc()`。独自 SVG セットを持ち込まない。
8. 仕様に無い挙動は足さない。迷ったら `docs/spec.md` に戻る。
</content>
</invoke>
