// 画面 1 の URL のクエリ（location.search）の購読。replaceState は popstate を出さないので、自前のイベントで知らせる

/** history.replaceState のあとに出すイベント */
export const URL_CHANGE = "jrank:urlchange";

/** useSyncExternalStore 用の購読関数 */
export function subscribeSearch(onChange: () => void) {
  window.addEventListener("popstate", onChange);
  window.addEventListener(URL_CHANGE, onChange);
  return () => {
    window.removeEventListener("popstate", onChange);
    window.removeEventListener(URL_CHANGE, onChange);
  };
}

export const getSearch = () => window.location.search;
/** 事前描画（サーバー）ではクエリが分からないので空 */
export const getServerSearch = () => "";
