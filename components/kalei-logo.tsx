export function KaleiLogo({ className = "h-10 w-10" }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      <polygon points="32,32 32,2 57.98,17" fill="#FF3D7F" />
      <polygon points="32,32 57.98,17 57.98,47" fill="#FF9F1C" />
      <polygon points="32,32 57.98,47 32,62" fill="#FFD23F" />
      <polygon points="32,32 32,62 6.02,47" fill="#2EC4B6" />
      <polygon points="32,32 6.02,47 6.02,17" fill="#3A86FF" />
      <polygon points="32,32 6.02,17 32,2" fill="#8338EC" />
      <polygon points="26,21 26,43 44,32" fill="#fff" stroke="#0b0b12" strokeWidth="2.5" strokeLinejoin="round" />
    </svg>
  );
}
