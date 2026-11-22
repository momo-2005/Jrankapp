import {
  ICON_COLORS,
  ICON_DOT,
  ICON_RULES,
  ICON_TRACE,
} from "@/components/SiteIcon";

/**
 * 読み込み中の表示（spec 4 章「全画面共通：読み込み中の表示」・AC105）。
 * サイトアイコンと同じ形を、罫線 → 折れ線 → 緑の点の波紋の順に描いてくり返す。動きは globals.css の .loading-mark
 */
export default function Loading() {
  return (
    <div className="loading-page" role="status">
      <div className="loading-center">
        <svg
          className="loading-mark"
          width="96"
          height="96"
          viewBox="0 0 512 512"
          aria-hidden="true"
          focusable="false"
        >
          <rect width="512" height="512" rx="112" fill={ICON_COLORS.tile} />
          <g stroke={ICON_COLORS.rule} strokeWidth="12" strokeLinecap="round">
            {ICON_RULES.map((y) => (
              <line
                key={y}
                className="loading-rule"
                pathLength={1}
                x1="88"
                y1={y}
                x2="424"
                y2={y}
              />
            ))}
          </g>
          <polyline
            className="loading-trace"
            pathLength={1}
            points={ICON_TRACE}
            fill="none"
            stroke={ICON_COLORS.trace}
            strokeWidth="40"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle
            className="loading-ring"
            {...ICON_DOT}
            fill="none"
            stroke={ICON_COLORS.dot}
            strokeWidth="10"
          />
          <circle
            className="loading-dot"
            {...ICON_DOT}
            fill={ICON_COLORS.dot}
          />
        </svg>
        <p className="loading-label">読み込み中…</p>
      </div>
    </div>
  );
}
