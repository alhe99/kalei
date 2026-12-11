"use client";

import { AnimatePresence, motion } from "motion/react";
import type { Guest } from "@/lib/use-room";

export function GuestStack({ guests, max = 8, size = 36 }: { guests: Guest[]; max?: number; size?: number }) {
  const shown = guests.slice(0, max);
  const extra = guests.length - shown.length;
  return (
    <div className="flex items-center">
      <div className="flex -space-x-2">
        <AnimatePresence>
          {shown.map((g) => (
            <motion.span key={g.name.toLowerCase()} title={g.name}
              initial={{ scale: 0, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0, opacity: 0 }}
              className={`relative flex items-center justify-center rounded-full border-2 border-[#0b0b12] font-black text-[#0b0b12] ${g.uploading ? "ring-2 ring-white" : ""}`}
              style={{ width: size, height: size, background: g.color, fontSize: size * 0.42 }}>
              {g.name.trim()[0]?.toUpperCase()}
              {g.uploading && <span className="absolute -bottom-0.5 -right-0.5 h-3 w-3 animate-ping rounded-full bg-white" />}
            </motion.span>
          ))}
        </AnimatePresence>
        {extra > 0 && (
          <span className="flex items-center justify-center rounded-full border-2 border-[#0b0b12] bg-white/15 text-xs font-black"
            style={{ width: size, height: size }}>+{extra}</span>
        )}
      </div>
    </div>
  );
}
