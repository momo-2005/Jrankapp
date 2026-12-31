// 散布図の略称の置き場所（spec 4 章「画面 1 の下：攻撃と守備の散布図」の「略称の置き場所（重なり回避）」）

export type LabelPoint = {
  id: string;
  /** 点の中心（px） */
  x: number;
  y: number;
  /** 円の半径（px） */
  r: number;
  /** 略称の大きさ（px） */
  width: number;
  height: number;
};

export type Box = { x: number; y: number; width: number; height: number };

export type LabelPlacement = {
  /** 略称の箱（左上と大きさ） */
  box: Box;
  /** 1 段遠い場所に置いたので、点と線で結ぶ */
  leader: boolean;
};

/** 略称の文字の大きさ（px）。760px 未満では 12px にする（AC174。lib/chart の chartTextSize） */
export const LABEL_FONT_SIZE = 11;
const GAP = 4;

/** 略称の幅の見積もり：全角は文字の大きさ、半角はその 0.6 倍（11px なら全角 11px・半角 6.6px） */
export const labelWidth = (text: string, fontSize = LABEL_FONT_SIZE) =>
  Array.from(text).reduce((sum, ch) => sum + (ch.codePointAt(0)! > 0xff ? fontSize : fontSize * 0.6), 0);

/** 右・左・上・下・右上・右下・左上・左下（点の縁から d 離す） */
function candidates(p: LabelPoint, d: number): Box[] {
  const { x, y, width: w, height: h } = p;
  const k = d / Math.SQRT2;
  const box = (bx: number, by: number) => ({ x: bx, y: by, width: w, height: h });
  return [
    box(x + d, y - h / 2),
    box(x - d - w, y - h / 2),
    box(x - w / 2, y - d - h),
    box(x - w / 2, y + d),
    box(x + k, y - k - h),
    box(x + k, y + k),
    box(x - k - w, y - k - h),
    box(x - k - w, y + k),
  ];
}

const intersection = (a: Box, b: Box) => {
  const w = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x);
  const h = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y);
  return w > 0 && h > 0 ? w * h : 0;
};

/** 円と箱が重なるか（箱の中で円の中心に最も近い点までの距離で判定） */
const hitsCircle = (b: Box, p: LabelPoint) => {
  const nx = Math.min(Math.max(p.x, b.x), b.x + b.width);
  const ny = Math.min(Math.max(p.y, b.y), b.y + b.height);
  return (nx - p.x) ** 2 + (ny - p.y) ** 2 < p.r ** 2;
};

/** 円は外接する正方形で面積を近似する（重なりの大小を比べるだけなので） */
const circleBox = (p: LabelPoint): Box => ({ x: p.x - p.r, y: p.y - p.r, width: p.r * 2, height: p.r * 2 });

/**
 * 略称の置き場所を決める。points は決める順（平均得点の小さい順など）に並べて渡す。
 * 近い 8 か所 → 1 段遠い 8 か所（線で結ぶ。文字の大きさぶん遠い）→ 近い 8 か所のうち重なりが最小の場所、の順。
 */
export function placeLabels(points: LabelPoint[], area: Box, fontSize = LABEL_FONT_SIZE): Map<string, LabelPlacement> {
  const placed: Box[] = [];
  const result = new Map<string, LabelPlacement>();

  const isFree = (b: Box) =>
    b.x >= area.x &&
    b.y >= area.y &&
    b.x + b.width <= area.x + area.width &&
    b.y + b.height <= area.y + area.height &&
    points.every((p) => !hitsCircle(b, p)) &&
    placed.every((other) => intersection(b, other) === 0);

  const overlapArea = (b: Box) =>
    b.width * b.height -
    intersection(b, area) +
    points.reduce((sum, p) => sum + (hitsCircle(b, p) ? intersection(b, circleBox(p)) : 0), 0) +
    placed.reduce((sum, other) => sum + intersection(b, other), 0);

  for (const p of points) {
    const near = candidates(p, p.r + GAP);
    let choice: LabelPlacement | undefined;
    const freeNear = near.find(isFree);
    if (freeNear) choice = { box: freeNear, leader: false };
    if (!choice) {
      const freeFar = candidates(p, p.r + GAP + fontSize).find(isFree);
      if (freeFar) choice = { box: freeFar, leader: true };
    }
    if (!choice) {
      let best = near[0];
      let bestArea = overlapArea(best);
      for (const b of near.slice(1)) {
        const a = overlapArea(b);
        if (a < bestArea) [best, bestArea] = [b, a];
      }
      choice = { box: best, leader: false };
    }
    placed.push(choice.box);
    result.set(p.id, choice);
  }
  return result;
}

/** 線の端：箱の中で点に最も近い位置 */
export const nearestOnBox = (b: Box, x: number, y: number) => ({
  x: Math.min(Math.max(x, b.x), b.x + b.width),
  y: Math.min(Math.max(y, b.y), b.y + b.height),
});
