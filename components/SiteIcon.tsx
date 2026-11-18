// サイトアイコン（spec 4 章「全画面共通：見た目」）。形は app/icon.svg と同じ。ヘッダーの飾りなので読み上げない
const RULES = [150, 220, 290, 360];

export function SiteIcon({ size = 24 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 512 512" aria-hidden="true" focusable="false">
      <rect width="512" height="512" rx="112" fill="#181c1a" />
      <g stroke="#3d4641" strokeWidth="12" strokeLinecap="round">
        {RULES.map((y) => (
          <line key={y} x1="88" y1={y} x2="424" y2={y} />
        ))}
      </g>
      <polyline
        points="96,360 180,290 256,326 336,190 416,150"
        fill="none"
        stroke="#fafaf8"
        strokeWidth="40"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="416" cy="150" r="40" fill="#2fa36b" />
    </svg>
  );
}
