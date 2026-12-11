"use client";

import { motion } from "motion/react";

const COLORS = ["#FF3D7F", "#FF9F1C", "#FFD23F", "#2EC4B6", "#3A86FF", "#8338EC"];

export function Confetti({ count = 28 }: { count?: number }) {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 overflow-visible">
      {Array.from({ length: count }).map((_, i) => {
        const angle = (i / count) * Math.PI * 2;
        const dist = 120 + ((i * 37) % 90);
        return (
          <motion.span key={i} className="absolute left-1/2 top-1/3 h-0 w-0"
            style={{ borderLeft: "9px solid transparent", borderRight: "9px solid transparent", borderBottom: `16px solid ${COLORS[i % COLORS.length]}` }}
            initial={{ x: 0, y: 0, opacity: 1, rotate: 0, scale: 0.4 }}
            animate={{ x: Math.cos(angle) * dist, y: Math.sin(angle) * dist + 80, opacity: 0, rotate: 360 + i * 40, scale: 1.2 }}
            transition={{ duration: 1.4, ease: [0.16, 1, 0.3, 1] }} />
        );
      })}
    </div>
  );
}
