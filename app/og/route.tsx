import { ImageResponse } from "next/og";
import { OG_FOOTER, OG_SIZE, ogText, resolveOgCard, type OgCard } from "@/lib/og";
import { FONT_FAMILY, loadOgFont } from "@/lib/ogFont";

// SNS 用のプレビュー画像（spec 5.6）。クエリごとに描く
const PAD = 56;
const CHART = { width: OG_SIZE.width - PAD * 2, height: 340 };
const INK = "#18181b";
const MUTED = "#71717a";
const GRID = "#e4e4e7";

export async function GET(request: Request): Promise<Response> {
  const card = resolveOgCard(new URL(request.url).searchParams);
  if (!card) return new Response("Not Found", { status: 404 });

  let font: ArrayBuffer;
  try {
    font = await loadOgFont(ogText(card));
  } catch (err) {
    console.error("OG 画像のフォントを取得できませんでした", err);
    // 失敗した結果を CDN に残さない
    return new Response("フォントを取得できませんでした", { status: 500, headers: { "Cache-Control": "no-store" } });
  }

  return new ImageResponse(<Card card={card} />, {
    ...OG_SIZE,
    fonts: [{ name: FONT_FAMILY, data: font, weight: 700, style: "normal" }],
    // データは 1 日 1 回しか変わらないので、CDN に 1 時間置く
    headers: { "Cache-Control": "public, max-age=0, s-maxage=3600" },
  });
}

function Card({ card }: { card: OgCard }) {
  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        padding: `44px ${PAD}px`,
        background: "#ffffff",
        color: INK,
        fontFamily: FONT_FAMILY,
      }}
    >
      <div style={{ fontSize: 52, fontWeight: 700 }}>{card.title}</div>
      <div style={{ fontSize: 28, color: MUTED, marginTop: 6 }}>{card.subtitle}</div>
      {card.legend.length > 0 ? (
        <div style={{ display: "flex", flexWrap: "wrap", marginTop: 14 }}>
          {card.legend.map((l, i) => (
            <div key={i} style={{ display: "flex", alignItems: "center", marginRight: 28, fontSize: 24 }}>
              <svg width="40" height="12" viewBox="0 0 40 12">
                <line x1="2" y1="6" x2="38" y2="6" stroke={l.color} strokeWidth="4" strokeDasharray={l.dash || undefined} />
              </svg>
              <span style={{ marginLeft: 8 }}>{l.label}</span>
            </div>
          ))}
        </div>
      ) : null}
      <div style={{ display: "flex", flexGrow: 1, alignItems: "flex-end" }}>
        {card.empty ? (
          <div style={{ display: "flex", width: "100%", height: CHART.height, alignItems: "center", justifyContent: "center", fontSize: 32, color: MUTED }}>
            {card.empty}
          </div>
        ) : (
          <Chart card={card} />
        )}
      </div>
      <div style={{ position: "absolute", right: PAD, bottom: 24, fontSize: 22, color: MUTED }}>{OG_FOOTER}</div>
    </div>
  );
}

/** 折れ線。勝ち点は 0 が下、順位は 1 位が上、首位との差は 0 が上 */
function Chart({ card }: { card: OgCard }) {
  const { width, height } = CHART;
  const x = (round: number) => ((round - 1) / Math.max(card.axisEnd - 1, 1)) * width;
  const y = (value: number) =>
    card.mode === "points"
      ? height - (value / Math.max(card.yMax, 1)) * height
      : card.mode === "gap"
        ? (value / Math.max(card.yMax, 1)) * height
        : ((value - 1) / Math.max(card.yMax - 1, 1)) * height;
  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`}>
      {[0, 0.25, 0.5, 0.75, 1].map((r) => (
        <line key={r} x1="0" x2={width} y1={r * height} y2={r * height} stroke={GRID} strokeWidth="2" />
      ))}
      {card.lines.map((line, i) => (
        <polyline
          key={i}
          points={line.values.map((v, r) => `${x(r + 1)},${y(v)}`).join(" ")}
          fill="none"
          stroke={line.color}
          strokeWidth="5"
          strokeLinejoin="round"
          strokeDasharray={line.dash ? line.dash.split(" ").map((n) => Number(n) * 2).join(" ") : undefined}
        />
      ))}
    </svg>
  );
}
