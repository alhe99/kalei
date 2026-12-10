import { ImageResponse } from "next/og";

export const alt = "Kalei Recap — Tu evento, contado por todos";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", background: "#0b0b12", color: "white" }}>
        <svg width="220" height="220" viewBox="0 0 64 64">
          <polygon points="32,32 32,2 57.98,17" fill="#FF3D7F" /><polygon points="32,32 57.98,17 57.98,47" fill="#FF9F1C" /><polygon points="32,32 57.98,47 32,62" fill="#FFD23F" /><polygon points="32,32 32,62 6.02,47" fill="#2EC4B6" /><polygon points="32,32 6.02,47 6.02,17" fill="#3A86FF" /><polygon points="32,32 6.02,17 32,2" fill="#8338EC" /><polygon points="26,21 26,43 44,32" fill="#fff" stroke="#0b0b12" strokeWidth="2.5" strokeLinejoin="round" />
        </svg>
        <div style={{ fontSize: 96, fontWeight: 800, marginTop: 24 }}>Kalei Recap</div>
        <div style={{ fontSize: 36, opacity: 0.75, marginTop: 8 }}>Tu evento, contado por todos. La IA arma el recap en vivo.</div>
      </div>
    ),
    size,
  );
}
