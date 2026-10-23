import "@testing-library/jest-dom/vitest";
import { afterEach } from "vitest";
import { cleanup } from "@testing-library/react";

// OG 画像のテストなど、node 環境で動くテストでは DOM が無いので何もしない
if (typeof window !== "undefined") {
  afterEach(() => {
    cleanup();
    // 画面 1 の状態は URL のクエリと sessionStorage に残るので、テストごとに初期化する
    window.history.replaceState(null, "", "/");
    window.sessionStorage.clear();
  });

  // jsdom はレイアウトをしないので要素の大きさが常に 0 になり、Recharts の
  // ResponsiveContainer がグラフを描かない。テストではブラウザ相当の大きさを返す
  const WIDTH = 720;
  const HEIGHT = 380;

  class ResizeObserverStub {
    constructor(private readonly callback: ResizeObserverCallback) {}
    observe(target: Element) {
      const contentRect = { width: WIDTH, height: HEIGHT, top: 0, left: 0, bottom: HEIGHT, right: WIDTH, x: 0, y: 0 };
      this.callback([{ target, contentRect } as unknown as ResizeObserverEntry], this as unknown as ResizeObserver);
    }
    unobserve() {}
    disconnect() {}
  }
  globalThis.ResizeObserver = ResizeObserverStub as unknown as typeof ResizeObserver;

  // 大きさを返すのはグラフの入れ物になる div だけ。Recharts が文字幅の計測に使う span まで
  // 720px にすると、目盛りの文字が重なると判定されて間引かれてしまう
  const sized = (el: HTMLElement) => el instanceof HTMLDivElement;
  Object.defineProperties(HTMLElement.prototype, {
    clientWidth: { configurable: true, get() { return sized(this) ? WIDTH : 0; } },
    clientHeight: { configurable: true, get() { return sized(this) ? HEIGHT : 0; } },
    offsetWidth: { configurable: true, get() { return sized(this) ? WIDTH : 0; } },
    offsetHeight: { configurable: true, get() { return sized(this) ? HEIGHT : 0; } },
  });
  HTMLElement.prototype.getBoundingClientRect = function () {
    const [w, h] = sized(this) ? [WIDTH, HEIGHT] : [0, 0];
    return { width: w, height: h, top: 0, left: 0, bottom: h, right: w, x: 0, y: 0, toJSON: () => ({}) } as DOMRect;
  };
}
