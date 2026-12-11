import { KaleiLogo } from "@/components/kalei-logo";

// Wordmark: "Kalei" en blanco + "Recap" con cada letra en un color del caleidoscopio.
// El tamaño sale del font-size del className (text-4xl, text-7xl, etc.); el logo escala en em.

const RECAP = [
  { ch: "R", color: "#FF3D7F" },
  { ch: "e", color: "#FF9F1C" },
  { ch: "c", color: "#FFD23F" },
  { ch: "a", color: "#2EC4B6" },
  { ch: "p", color: "#3A86FF" },
];

export function KaleiWordmark({
  className = "text-5xl",
  withLogo = true,
  animated = true,
  as: Tag = "span",
}: {
  className?: string;
  withLogo?: boolean;
  animated?: boolean;
  as?: "span" | "h1" | "h2" | "div";
}) {
  return (
    <Tag className={`font-display inline-flex items-center gap-[0.28em] leading-none ${className}`} aria-label="Kalei Recap">
      {withLogo && <KaleiLogo className="h-[1.15em] w-[1.15em] shrink-0" animated={animated} />}
      <span aria-hidden="true" className="kalei-wordmark whitespace-nowrap">
        <span className="text-white">Kalei</span>
        <span className="ml-[0.12em]">
          {RECAP.map((l, i) => (
            <span
              key={l.ch}
              className={animated ? "kalei-letter" : undefined}
              style={{ color: l.color, animationDelay: animated ? `${420 + i * 60}ms` : undefined, display: "inline-block" }}
            >
              {l.ch}
            </span>
          ))}
        </span>
      </span>
    </Tag>
  );
}
