import { ImageResponse } from "next/og";

export const alt = "Kalei Recap — Tu evento, contado por todos";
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
const RECAP: [string, string][] = [["R", "#FF3D7F"], ["e", "#FF9F1C"], ["c", "#FFD23F"], ["a", "#2EC4B6"], ["p", "#3A86FF"]];

const SUB = "Tu evento, contado por todos. La IA arma el recap en vivo.";

async function loadFont(wght: number, text: string) {
  try {
    const css = await (await fetch(`https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@96,${wght}&text=${encodeURIComponent(text)}`)).text();
    const url = css.match(/src: url\((.+?)\) format/)?.[1];
    return url ? await (await fetch(url)).arrayBuffer() : null;
  } catch {
    return null;
  }
}

export default async function OpengraphImage() {
  const [font, body] = await Promise.all([loadFont(800, "KaleiRcap"), loadFont(400, SUB)]);
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: "#0b0b12", color: "white", position: "relative", overflow: "hidden" }}>
        <svg width="900" height="900" viewBox="0 0 64 64" style={{ position: "absolute", right: -260, top: -135, opacity: 0.12 }}>
          {SHARDS.map(([p, c]) => <polygon key={c} points={p} fill={c} />)}
        </svg>
        <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-start", width: 1000 }}>
          <svg width="150" height="150" viewBox="0 0 64 64">
            {SHARDS.map(([p, c]) => <polygon key={c} points={p} fill={c} />)}
            <polygon points="26,21 26,43 44,32" fill="#fff" stroke="#0b0b12" strokeWidth="2.5" strokeLinejoin="round" />
          </svg>
          <div style={{ display: "flex", fontSize: 150, fontWeight: 800, letterSpacing: -5, marginTop: 20, fontFamily: font ? "Bricolage" : "sans-serif", lineHeight: 1 }}>
            <span>Kalei</span>
            <span style={{ display: "flex", marginLeft: 22 }}>
              {RECAP.map(([ch, c]) => <span key={ch} style={{ color: c }}>{ch}</span>)}
            </span>
          </div>
          <div style={{ fontSize: 40, opacity: 0.75, marginTop: 28, fontFamily: body ? "BricolageText" : "sans-serif" }}>{SUB}</div>
        </div>
      </div>
    ),
    { ...size, fonts: [
      ...(font ? [{ name: "Bricolage", data: font, weight: 800 as const, style: "normal" as const }] : []),
      ...(body ? [{ name: "BricolageText", data: body, weight: 400 as const, style: "normal" as const }] : []),
    ] },
  );
}
