import type { CSSProperties } from "react";

// Kalei = caleidoscopio: 6 fragmentos de colores que se juntan en un hexágono.
// animated: los fragmentos entran desde afuera y el hexágono "gira" de a 60°
// como un caleidoscopio (los colores cambian de lugar). Respeta prefers-reduced-motion.

const SHARDS = [
  { points: "32,32 32,2 57.98,17", fill: "#FF3D7F", dx: 8.7, dy: -15 },
  { points: "32,32 57.98,17 57.98,47", fill: "#FF9F1C", dx: 17.3, dy: 0 },
  { points: "32,32 57.98,47 32,62", fill: "#FFD23F", dx: 8.7, dy: 15 },
  { points: "32,32 32,62 6.02,47", fill: "#2EC4B6", dx: -8.7, dy: 15 },
  { points: "32,32 6.02,47 6.02,17", fill: "#3A86FF", dx: -17.3, dy: 0 },
  { points: "32,32 6.02,17 32,2", fill: "#8338EC", dx: -8.7, dy: -15 },
];

const ORIGIN: CSSProperties = { transformBox: "view-box", transformOrigin: "32px 32px" };

export function KaleiLogo({
  className = "h-10 w-10",
  animated = true,
}: {
  className?: string;
  animated?: boolean;
}) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true" overflow="visible">
      <g className={animated ? "kalei-turn" : undefined} style={ORIGIN}>
        {SHARDS.map((s, i) => (
          <polygon
            key={s.fill}
            points={s.points}
            fill={s.fill}
            className={animated ? "kalei-shard" : undefined}
            style={
              animated
                ? ({ ...ORIGIN, "--dx": `${s.dx * 1.8}px`, "--dy": `${s.dy * 1.8}px`, "--rot": `${i % 2 ? 50 : -50}deg`, animationDelay: `${i * 70}ms` } as CSSProperties)
                : undefined
            }
          />
        ))}
        {/* líneas finas de espejo entre fragmentos */}
        <g stroke="#0b0b12" strokeOpacity="0.35" strokeWidth="0.8">
          <line x1="32" y1="32" x2="32" y2="2" />
          <line x1="32" y1="32" x2="57.98" y2="17" />
          <line x1="32" y1="32" x2="57.98" y2="47" />
          <line x1="32" y1="32" x2="32" y2="62" />
          <line x1="32" y1="32" x2="6.02" y2="47" />
          <line x1="32" y1="32" x2="6.02" y2="17" />
        </g>
      </g>
      <polygon
        points="26,21 26,43 44,32"
        fill="#fff"
        stroke="#0b0b12"
        strokeWidth="2.5"
        strokeLinejoin="round"
        className={animated ? "kalei-play" : undefined}
        style={ORIGIN}
      />
    </svg>
  );
}
