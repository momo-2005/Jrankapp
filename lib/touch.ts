// グラフはスワイプ・長押しに反応しない（spec 4 章「全画面共通：見た目」の「グラフのタッチ操作」）
import type { SyntheticEvent } from "react";

/**
 * タッチのイベントを、グラフの外枠のキャプチャ段階で止めて Recharts に届かせない。
 * preventDefault はしないので、ページのスクロールはそのままできる。タップは、指を離したあとに
 * ブラウザが出すマウスのイベント（mousemove・click）で今までどおりツールチップ・強調が出る
 */
const stop = (event: SyntheticEvent) => event.stopPropagation();

/** グラフの外枠（<figure>）に広げて使う */
export const IGNORE_TOUCH = {
  onTouchStartCapture: stop,
  onTouchMoveCapture: stop,
  onTouchEndCapture: stop,
} as const;
