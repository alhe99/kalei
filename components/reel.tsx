"use client";

import { useEffect, useState } from "react";

const INTRO_MS = 2200;
import { AnimatePresence, motion } from "motion/react";
import type { Recap } from "@/lib/types";
import { KaleiLogo } from "@/components/kalei-logo";

const SCENE_MS = 3000;
const KEN_BURNS = [
  { from: { scale: 1.05, x: "-3%", y: "0%" }, to: { scale: 1.2, x: "3%", y: "-2%" } },
  { from: { scale: 1.2, x: "2%", y: "2%" }, to: { scale: 1.05, x: "-2%", y: "0%" } },
  { from: { scale: 1.05, x: "0%", y: "3%" }, to: { scale: 1.18, x: "0%", y: "-3%" } },
  { from: { scale: 1.18, x: "-2%", y: "-2%" }, to: { scale: 1.04, x: "2%", y: "2%" } },
];

export function Reel({ recap }: { recap: Recap }) {
  const scenes = recap.scenes.scenes;
  const [idx, setIdx] = useState(-1);
  const [run, setRun] = useState(0);
  const [ready, setReady] = useState<Record<string, true>>({});
  const done = idx >= scenes.length;

  useEffect(() => {
    setIdx(-1);
  }, [recap.id, run]);

  // Precarga todas las fotos del guion durante la intro: ninguna escena entra en blanco.
  useEffect(() => {
    for (const s of recap.scenes.scenes) {
      const im = new Image();
      im.decoding = "async";
      im.onload = () => setReady((r) => (r[s.url] ? r : { ...r, [s.url]: true }));
      im.src = s.url;
    }
  }, [recap.id, recap.scenes.scenes]);

  useEffect(() => {
    if (done) return;
    const t = setTimeout(() => setIdx((i) => i + 1), idx === -1 ? INTRO_MS : SCENE_MS);
    return () => clearTimeout(t);
  }, [idx, done, run]);

  const s = scenes[idx];
  const kb = KEN_BURNS[idx % KEN_BURNS.length];

  return (
    <div className="relative aspect-[9/16] h-full max-h-[88dvh] overflow-hidden rounded-[2rem] bg-black"
      onClick={() => (done ? setRun((r) => r + 1) : setIdx((i) => i + 1))}>
      {/* barras de progreso estilo stories */}
      <div className="absolute inset-x-3 top-3 z-30 flex gap-1">
        {scenes.map((_, i) => (
          <div key={i} className="h-1 flex-1 overflow-hidden rounded-full bg-white/30">
            {i < idx || done ? (
              <div className="h-full w-full bg-white" />
            ) : i === idx ? (
              <motion.div key={`${run}-${idx}`} className="h-full bg-white" initial={{ width: "0%" }} animate={{ width: "100%" }}
                transition={{ duration: SCENE_MS / 1000, ease: "linear" }} />
            ) : null}
          </div>
        ))}
      </div>

      <AnimatePresence mode="popLayout" initial={false}>
        {idx === -1 ? (
          <motion.div key={`intro-${run}`} className="absolute inset-0 flex flex-col items-center justify-center gap-6 overflow-hidden bg-[#0b0b12] p-8 text-center"
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, scale: 1.3 }} transition={{ duration: 0.35 }}>
            <motion.div className="relative" initial={{ rotate: -180, scale: 0 }} animate={{ rotate: 0, scale: 1 }} transition={{ type: "spring", stiffness: 160, damping: 14 }}>
              <KaleiLogo className="h-28 w-28" />
            </motion.div>
            <h3 className="font-display relative text-5xl uppercase leading-[0.95] tracking-tight">
              {recap.title.split(" ").map((w, i) => (
                <motion.span key={i} className="mr-[0.25em] inline-block" initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.35 + i * 0.1, type: "spring", stiffness: 300, damping: 20 }}>{w}</motion.span>
              ))}
            </h3>
            <motion.p className="relative text-lg font-bold text-white/80" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.9 }}>
              {recap.scenes.photos} fotos · {recap.scenes.people} personas
            </motion.p>
          </motion.div>
        ) : !done && s ? (
          <motion.div key={`${run}-${idx}`} className="absolute inset-0"
            initial={{ opacity: 0, scale: 1.25 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.9 }}
            transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {!ready[s.url] && <div aria-hidden className="skel absolute inset-0" />}
            <img src={s.url} alt="" className={`absolute inset-0 h-full w-full scale-125 object-cover blur-2xl transition-opacity duration-500 ${ready[s.url] ? "opacity-60" : "opacity-0"}`} />
            <motion.img src={s.url} alt={s.text} className={`absolute inset-0 h-full w-full object-contain transition-opacity duration-500 ${ready[s.url] ? "opacity-100" : "opacity-0"}`}
              initial={kb.from} animate={kb.to} transition={{ duration: SCENE_MS / 1000 + 0.6, ease: "linear" }} />
            <div className="absolute inset-0 bg-gradient-to-b from-black/50 via-transparent to-black/80" />
            <div className="absolute inset-x-6 bottom-10 z-20 flex flex-col gap-4">
              <h3 className="font-display text-[2.6rem] uppercase leading-[0.95] tracking-tight drop-shadow-lg">
                {s.text.split(" ").map((w, i) => (
                  <motion.span key={i} className="mr-[0.25em] inline-block" initial={{ opacity: 0, y: 24, rotate: -4 }}
                    animate={{ opacity: 1, y: 0, rotate: 0 }} transition={{ delay: 0.15 + i * 0.09, type: "spring", stiffness: 380, damping: 22 }}>
                    {w}
                  </motion.span>
                ))}
              </h3>
              {s.quote && (
                <motion.p className="max-w-[90%] rounded-2xl bg-white px-4 py-3 text-lg font-semibold leading-snug text-black"
                  initial={{ opacity: 0, x: -40 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.7, type: "spring", stiffness: 260, damping: 24 }}>
                  “{s.quote}” <span className="font-black">{s.quote_author}</span>
                </motion.p>
              )}
            </div>
          </motion.div>
        ) : (
          <motion.div key={`end-${run}`} className="absolute inset-0 flex flex-col items-center justify-center gap-5 bg-[#FF3D7F] p-8 text-center text-[#0b0b12]"
            initial={{ opacity: 0, scale: 1.1 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.45 }}>
            <motion.h3 className="font-display text-5xl leading-none" initial={{ y: 30, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.15 }}>
              {recap.title}
            </motion.h3>
            <motion.p className="text-xl font-bold" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.45 }}>
              {recap.scenes.photos} fotos · {recap.scenes.people} personas
            </motion.p>
            <motion.div className="mt-6 flex items-center gap-2 rounded-full bg-[#0b0b12] px-4 py-2 text-white" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.75 }}>
              <KaleiLogo className="h-7 w-7" />
              <span className="font-bold">Hecho con Kalei</span>
            </motion.div>
            <p className="absolute bottom-6 text-sm font-semibold">Toca para repetir</p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
