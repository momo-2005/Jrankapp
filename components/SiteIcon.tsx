// サイトアイコン（spec 4 章「全画面共通：見た目」）。形は app/icon.svg と同じ。ヘッダーの飾りなので読み上げない
// 形の数値は読み込み中の表示（app/loading.tsx）でも使うので、ここを正本にする
export const ICON_RULES = [150, 220, 290, 360];
export const ICON_TRACE = "96,360 180,290 256,326 336,190 416,150";
export const ICON_DOT = { cx: 416, cy: 150, r: 40 };
export const ICON_COLORS = { tile: "#181c1a", rule: "#3d4641", trace: "#fafaf8", dot: "#2fa36b" };

export function SiteIcon({ size = 24 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 512 512" aria-hidden="true" focusable="false">
      <rect width="512" height="512" rx="112" fill={ICON_COLORS.tile} />
      <g stroke={ICON_COLORS.rule} strokeWidth="12" strokeLinecap="round">
        {ICON_RULES.map((y) => (
          <line key={y} x1="88" y1={y} x2="424" y2={y} />
        ))}
      </g>
      <polyline
        points={ICON_TRACE}
        fill="none"
        stroke={ICON_COLORS.trace}
        strokeWidth="40"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle {...ICON_DOT} fill={ICON_COLORS.dot} />
    </svg>
  );
}
