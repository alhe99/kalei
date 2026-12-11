import { ImageResponse } from "next/og";
import { getRecap } from "@/lib/recap-server";

export const alt = "Recap hecho con Kalei";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const SHARDS = [
  ["32,32 32,2 57.98,17", "#FF3D7F"],
  ["32,32 57.98,17 57.98,47", "#FF9F1C"],
  ["32,32 57.98,47 32,62", "#FFD23F"],
  ["32,32 32,62 6.02,47", "#2EC4B6"],
  ["32,32 6.02,47 6.02,17", "#3A86FF"],
  ["32,32 6.02,17 32,2", "#8338EC"],
];

async function loadFont(text: string) {
  try {
    const css = await (await fetch(`https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@96,800&text=${encodeURIComponent(text)}`)).text();
    const url = css.match(/src: url\((.+?)\) format/)?.[1];
    return url ? await (await fetch(url)).arrayBuffer() : null;
  } catch {
    return null;
  }
}

export default async function Image({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const recap = await getRecap(id);
  const title = recap?.title ?? "Kalei Recap";
  const photos = (recap?.scenes.scenes ?? []).slice(0, 4).map((s) => s.url);
  const stats = recap ? `${recap.scenes.photos} fotos · ${recap.scenes.people} personas` : "";
  const font = await loadFont(title + stats + "Hecho con Kalei Recap");

  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", background: "#0b0b12", color: "white" }}>
        <div style={{ display: "flex", flexWrap: "wrap", width: 630, height: 630 }}>
          {photos.map((src, i) => (
            // eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text
            <img key={i} src={src} width={photos.length === 1 ? 630 : 315} height={photos.length <= 2 ? 630 : 315}
              style={{ objectFit: "cover", width: photos.length === 1 ? 630 : 315, height: photos.length <= 2 ? 630 : 315 }} />
          ))}
        </div>
        <div style={{ display: "flex", flexDirection: "column", justifyContent: "center", padding: "0 56px", flex: 1 }}>
          <svg width="96" height="96" viewBox="0 0 64 64">
            {SHARDS.map(([p, c]) => <polygon key={c} points={p} fill={c} />)}
            <polygon points="26,21 26,43 44,32" fill="#fff" stroke="#0b0b12" strokeWidth="2.5" strokeLinejoin="round" />
          </svg>
          <div style={{ fontSize: title.length > 28 ? 52 : 64, fontWeight: 800, lineHeight: 1.02, letterSpacing: -2, marginTop: 28, fontFamily: font ? "Bricolage" : "sans-serif" }}>
            {title}
          </div>
          {stats && <div style={{ fontSize: 30, opacity: 0.75, marginTop: 20 }}>{stats}</div>}
          <div style={{ display: "flex", marginTop: 36, fontSize: 28, fontWeight: 800, fontFamily: font ? "Bricolage" : "sans-serif" }}>
            <span style={{ opacity: 0.8 }}>Hecho con&nbsp;</span>
            <span>Kalei&nbsp;</span>
            {[["R", "#FF3D7F"], ["e", "#FF9F1C"], ["c", "#FFD23F"], ["a", "#2EC4B6"], ["p", "#3A86FF"]].map(([ch, c]) => (
              <span key={ch} style={{ color: c }}>{ch}</span>
            ))}
          </div>
        </div>
      </div>
    ),
    { ...size, fonts: font ? [{ name: "Bricolage", data: font, weight: 800, style: "normal" }] : undefined },
  );
}
