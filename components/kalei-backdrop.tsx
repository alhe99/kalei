export function KaleiBackdrop({ dim = 70 }: { dim?: number }) {
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
      <div className="spin-slow absolute left-1/2 top-1/2 h-[160vmax] w-[160vmax] -translate-x-1/2 -translate-y-1/2 opacity-30 blur-3xl"
        style={{ background: "conic-gradient(from 0deg, #FF3D7F, #FF9F1C, #FFD23F, #2EC4B6, #3A86FF, #8338EC, #FF3D7F)" }} />
      <div className="absolute inset-0" style={{ background: `rgba(11, 11, 18, ${dim / 100})` }} />
    </div>
  );
}
