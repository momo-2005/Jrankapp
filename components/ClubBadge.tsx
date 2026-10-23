"use client";

import { useEffect, useRef, useState } from "react";
import { BADGE_SIZE } from "@/lib/badge";
import { clubColorVars } from "@/lib/color";

type Props = {
  /** badgeSrc() の結果。null なら色見本を出す */
  src: string | null;
  color: string;
};

/** クラブ名の左のエンブレム。無い・読み込めないときは色見本（spec 4 章 画面 3） */
export function ClubBadge({ src, color }: Props) {
  const [failed, setFailed] = useState(false);
  const ref = useRef<HTMLImageElement>(null);

  useEffect(() => {
    // ハイドレーション前に読み込みに失敗すると onError が呼ばれないため、マウント時にも確かめる
    const img = ref.current;
    if (img?.complete && img.naturalWidth === 0) setFailed(true);
  }, [src]);

  if (!src || failed) return <span className="swatch" style={clubColorVars(color)} aria-hidden />;

  return (
    // 外部の小さな画像を 1 枚出すだけなので、next/image の最適化（Vercel の変換枠を使う）は通さない
    // eslint-disable-next-line @next/next/no-img-element
    <img
      ref={ref}
      className="club-badge"
      src={src}
      alt=""
      width={BADGE_SIZE}
      height={BADGE_SIZE}
      onError={() => setFailed(true)}
    />
  );
}
