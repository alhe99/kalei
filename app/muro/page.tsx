"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { AnimatePresence, LayoutGroup, motion } from "motion/react";
import { QRCodeSVG } from "qrcode.react";
import { createClient } from "@/lib/supabase/client";
import type { Photo } from "@/lib/types";
import { KaleiWordmark } from "@/components/kalei-wordmark";
import { GuestStack } from "@/components/guest-stack";
import { useRoom } from "@/lib/use-room";

const PENDING = "Llegando ahora";
const COLORS: Record<string, string> = {
  [PENDING]: "#ffffff",
  Llegada: "#FF9F1C",
  Gente: "#FF3D7F",
  Charlas: "#3A86FF",
  "Manos al código": "#2EC4B6",
  "Comida y café": "#FFD23F",
  Momentos: "#8338EC",
};
const PALETTE = ["#FF3D7F", "#FF9F1C", "#FFD23F", "#2EC4B6", "#3A86FF", "#8338EC"];
const SHARDS = [
  "polygon(0 0, 100% 0, 0 100%)",
  "polygon(100% 0, 100% 100%, 0 100%)",
  "polygon(50% 0, 100% 100%, 0 100%)",
  "polygon(0 0, 100% 50%, 0 100%)",
  "polygon(0 0, 100% 0, 50% 100%)",
  "polygon(100% 0, 0 50%, 100% 100%)",
];
const catOf = (p: Photo) => p.category ?? (p.status === "pending" ? PENDING : "Momentos");

function merge(prev: Photo[], rows: Photo[]) {
  const map = new Map(prev.map((p) => [p.id, p]));
  for (const r of rows) map.set(r.id, { ...map.get(r.id), ...r });
  return [...map.values()];
}

function spanOf(p: Photo, aspect?: number) {
  const s = p.score ?? 0;
  if (s >= 8) return "col-span-2 row-span-2";
  if (s >= 6) return aspect && aspect < 0.85 ? "row-span-2" : "col-span-2";
  return "";
}

export default function Muro() {
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [origin, setOrigin] = useState("");
  const [aspects, setAspects] = useState<Record<string, number>>({});
  const [queue, setQueue] = useState<Photo[]>([]);
  const [filter, setFilter] = useState<string | null>(null);
  const [spot, setSpot] = useState<string | null>(null);
  const [vp, setVp] = useState({ w: 1920, h: 1080 });
  const guests = useRoom({ role: "wall" });
  const uploading = guests.filter((g) => g.uploading);

  useEffect(() => {
    setOrigin(window.location.origin);
    const onResize = () => setVp({ w: window.innerWidth, h: window.innerHeight });
    onResize();
    window.addEventListener("resize", onResize);
    const sb = createClient();
    sb.from("photos").select("*").order("created_at", { ascending: false }).limit(400)
      .then(({ data }) => data && setPhotos((prev) => merge(prev, data as Photo[])));
    const ch = sb
      .channel("muro")
      .on("postgres_changes", { event: "*", schema: "public", table: "photos" }, (payload) => {
        const row = payload.new as Photo;
        if (!row?.id) return;
        setPhotos((prev) => merge(prev, [row]));
        if (payload.eventType === "INSERT") setQueue((q) => [...q, row]);
      })
      .subscribe();
    return () => {
      sb.removeChannel(ch);
      window.removeEventListener("resize", onResize);
    };
  }, []);

  // Entrada en grande de cada foto nueva, una por una.
  const featured = queue[0];
  useEffect(() => {
    if (!featured) return;
    const t = setTimeout(() => setQueue((q) => q.slice(1)), 3400);
    return () => clearTimeout(t);
  }, [featured]);

  // Foco rotando sobre los mejores momentos.
  useEffect(() => {
    const t = setInterval(() => {
      const top = photos.filter((p) => (p.score ?? 0) >= 6);
      const pool = top.length ? top : photos;
      if (pool.length) setSpot(pool[Math.floor(Math.random() * pool.length)].id);
    }, 4500);
    return () => clearInterval(t);
  }, [photos]);

  const live = useMemo(() => photos.find((p) => p.id === featured?.id) ?? featured, [photos, featured]);

  const cats = useMemo(() => {
    const m = new Map<string, number>();
    for (const p of photos) m.set(catOf(p), (m.get(catOf(p)) ?? 0) + 1);
    return [...m.entries()].sort((a, b) => (a[0] === PENDING ? -1 : b[0] === PENDING ? 1 : b[1] - a[1]));
  }, [photos]);

  const tiles = useMemo(() => {
    const order = new Map(cats.map(([c], i) => [c, i]));
    return photos
      .filter((p) => !filter || catOf(p) === filter)
      .sort((a, b) =>
        (order.get(catOf(a))! - order.get(catOf(b))!) ||
        ((b.score ?? 0) - (a.score ?? 0)) ||
        b.created_at.localeCompare(a.created_at),
      );
  }, [photos, cats, filter]);

  const people = useMemo(() => new Set(photos.map((p) => p.author.trim().toLowerCase())).size, [photos]);
  const reviews = useMemo(() => photos.filter((p) => p.review).slice(0, 30), [photos]);
  const cellPx = vp.w < 640 ? 120 : photos.length <= 12 ? 190 : photos.length <= 30 ? 165 : 140;
  const cell = `${cellPx}px`;
  const cols = Math.max(2, Math.floor((vp.w - 32 + 8) / (cellPx + 8)));
  const rows = Math.max(2, Math.ceil((vp.h - 150) / (cellPx + 8)));
  const cellsUsed = tiles.reduce((n, p) => n + (spanOf(p, aspects[p.id]).includes("col-span-2 row-span-2") ? 4 : spanOf(p, aspects[p.id]) ? 2 : 1), 0);
  const fillers = filter ? 0 : Math.max(0, cols * rows - cellsUsed);

  return (
    <main className="relative min-h-dvh overflow-hidden pb-20">
      {/* fondo caleidoscopio */}
      <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
        <div className="spin-slow absolute left-1/2 top-1/2 h-[160vmax] w-[160vmax] -translate-x-1/2 -translate-y-1/2 opacity-25 blur-3xl"
          style={{ background: "conic-gradient(from 0deg, #FF3D7F, #FF9F1C, #FFD23F, #2EC4B6, #3A86FF, #8338EC, #FF3D7F)" }} />
        <div className="absolute inset-0 bg-[#0b0b12]/70" />
      </div>

      <header className="sticky top-0 z-30 flex flex-wrap items-center gap-4 bg-[#0b0b12]/70 px-6 py-4 backdrop-blur-xl">
        <div className="mr-auto">
          <KaleiWordmark as="h1" className="text-5xl" />
          <p className="mt-1 flex items-center gap-2 text-white/70">
            <span className="inline-block h-2.5 w-2.5 animate-pulse rounded-full bg-red-500" />
            EN VIVO · <b className="text-white tabular-nums">{photos.length}</b> fotos · <b className="text-white tabular-nums">{people}</b> personas · <b className="text-white tabular-nums">{guests.length}</b> conectados
          </p>
        </div>
        <GuestStack guests={guests} max={10} size={40} />
        <nav className="flex flex-wrap gap-2">
          {cats.map(([c, n]) => (
            <button key={c} onClick={() => setFilter(filter === c ? null : c)}
              className="flex items-center gap-2 rounded-full border px-3 py-1.5 text-sm font-bold transition"
              style={{ borderColor: COLORS[c] ?? "#fff", background: filter === c ? COLORS[c] : "transparent", color: filter === c ? "#0b0b12" : "white" }}>
              <span className="h-2.5 w-2.5 rounded-full" style={{ background: COLORS[c] ?? "#fff" }} />
              {c} <span className="opacity-60">{n}</span>
            </button>
          ))}
        </nav>
        <Link href="/recap" className="rounded-2xl bg-white px-5 py-3 text-lg font-black text-black transition hover:scale-105">Armar recap ▶</Link>
        {origin && (
          <div className="flex items-center gap-3 rounded-2xl bg-white p-2 text-black">
            <QRCodeSVG value={`${origin}/subir`} size={88} />
            <p className="hidden w-24 text-sm font-black leading-tight xl:block">Escanea y sube tu foto</p>
          </div>
        )}
      </header>

      <LayoutGroup>
        <div className="grid grid-flow-dense gap-2 px-4 pt-2" style={{ gridTemplateColumns: `repeat(auto-fill, minmax(${cell}, 1fr))`, gridAutoRows: cell }}>
          <AnimatePresence initial={false}>
            {tiles.filter((p) => p.id !== featured?.id).map((p, i) => {
              const c = COLORS[catOf(p)] ?? "#fff";
              const isSpot = spot === p.id;
              return (
                <motion.figure key={p.id} layoutId={p.id} layout
                  initial={{ opacity: 0, scale: 0.5, rotate: -6 }} animate={{ opacity: 1, scale: 1, rotate: 0 }} exit={{ opacity: 0, scale: 0.5 }}
                  transition={{ type: "spring", stiffness: 220, damping: 26 }}
                  className={`group relative overflow-hidden rounded-2xl bg-white/5 ${spanOf(p, aspects[p.id])}`}
                  style={{ boxShadow: isSpot ? `0 0 0 3px ${c}, 0 0 40px ${c}aa` : `inset 0 0 0 1px ${c}55`, zIndex: isSpot ? 10 : 1 }}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={p.url} alt={p.caption ?? `Foto de ${p.author}`} decoding="async"
                    onLoad={(e) => { const im = e.currentTarget; setAspects((a) => (a[p.id] ? a : { ...a, [p.id]: im.naturalWidth / im.naturalHeight })); }}
                    className={`h-full w-full object-cover ${i % 2 ? "kb-alt" : "kb"}`} style={{ animationDelay: `-${(i * 3.7) % 18}s` }} />
                  <span className="absolute left-2 top-2 flex items-center gap-1.5 rounded-full bg-black/60 px-2.5 py-1 text-xs font-bold backdrop-blur">
                    <span className="h-2 w-2 rounded-full" style={{ background: c }} />{catOf(p)}
                  </span>
                  {(p.score ?? 0) >= 8 && <span className="absolute right-2 top-2 rounded-full bg-[#FFD23F] px-2.5 py-1 text-xs font-black text-black">★ momento top</span>}
                  <figcaption className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/95 via-black/50 to-transparent p-3 pt-14">
                    {p.caption ? (
                      <motion.p key={p.caption} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
                        className={`font-black leading-tight ${(p.score ?? 0) >= 8 ? "text-2xl" : "text-base"}`}>{p.caption}</motion.p>
                    ) : p.status === "pending" ? (
                      <p className="animate-pulse text-sm font-semibold text-white/80">✨ La IA está mirando…</p>
                    ) : null}
                    <p className="mt-1 text-xs font-semibold text-white/70">— {p.author}</p>
                  </figcaption>
                </motion.figure>
              );
            })}
          </AnimatePresence>
          {Array.from({ length: fillers }).map((_, i) => {
            const src = photos.length ? photos[(i * 7) % photos.length].url : null;
            const tint = PALETTE[i % PALETTE.length];
            const tint2 = PALETTE[(i + 3) % PALETTE.length];
            const invite = i % 11 === 5;
            return (
              <Link key={`f${i}`} href="/subir" aria-label="Sube tu foto"
                className="relative overflow-hidden rounded-2xl bg-[#0b0b12]">
                {src && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={src} alt="" aria-hidden decoding="async"
                    className={`absolute inset-0 h-full w-full scale-[2.2] object-cover opacity-45 ${i % 2 ? "kb" : "kb-alt"}`}
                    style={{ objectPosition: `${(i * 37) % 100}% ${(i * 53) % 100}%`, animationDelay: `-${(i * 2.3) % 18}s` }} />
                )}
                <div className="absolute inset-0 mix-blend-color" style={{ background: tint }} />
                <div className="absolute inset-0 opacity-50 mix-blend-overlay" style={{ background: tint2, clipPath: SHARDS[i % SHARDS.length] }} />
                <div className="absolute inset-0 bg-[#0b0b12]/50" />
                {invite && (
                  <span className="absolute inset-0 flex items-center justify-center px-3 text-center text-base font-black drop-shadow-lg">📸 Tu foto aquí</span>
                )}
              </Link>
            );
          })}
        </div>

        {/* entrada en grande de la foto nueva */}
        <AnimatePresence>
          {live && (
            <motion.div key={`ov-${live.id}`} className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-6 bg-black/75 p-10 backdrop-blur-md"
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <motion.p className="text-4xl font-black" initial={{ y: -30, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.2 }}>
                📸 {live.author} acaba de subir
              </motion.p>
              <motion.div layoutId={live.id} className="overflow-hidden rounded-3xl shadow-2xl ring-4 ring-white"
                initial={{ scale: 0.3, rotate: -12 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: "spring", stiffness: 200, damping: 18 }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={live.url} alt="" className="max-h-[62vh] max-w-[80vw] object-contain" />
              </motion.div>
              {live.review && (
                <motion.p className="max-w-3xl text-center text-3xl font-bold italic" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.5 }}>
                  “{live.review}”
                </motion.p>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </LayoutGroup>

      {photos.length === 0 && <p className="mt-24 text-center text-2xl text-white/60">Escanea el QR y sube la primera foto ✨</p>}

      {/* quién está subiendo ahora (Realtime Presence) */}
      <div className="fixed bottom-20 left-6 z-40 flex flex-col gap-2">
        <AnimatePresence>
          {uploading.slice(0, 4).map((g) => (
            <motion.div key={g.name.toLowerCase()} className="flex items-center gap-3 rounded-full border border-white/15 bg-black/80 py-2 pl-2 pr-5 text-lg font-bold shadow-2xl backdrop-blur"
              initial={{ x: -60, opacity: 0 }} animate={{ x: 0, opacity: 1 }} exit={{ x: -60, opacity: 0 }}>
              <span className="flex h-9 w-9 items-center justify-center rounded-full font-black text-[#0b0b12]" style={{ background: g.color }}>{g.name[0]?.toUpperCase()}</span>
              {g.name} está subiendo {g.count > 1 ? `${g.count} fotos` : "una foto"}
              <span className="flex gap-1">
                {[0, 1, 2].map((d) => (
                  <motion.span key={d} className="h-1.5 w-1.5 rounded-full bg-white" animate={{ opacity: [0.2, 1, 0.2] }} transition={{ repeat: Infinity, duration: 1, delay: d * 0.2 }} />
                ))}
              </span>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>

      {/* cinta de reseñas */}
      {reviews.length > 0 && (
        <div className="fixed inset-x-0 bottom-0 z-30 overflow-hidden border-t border-white/10 bg-black/70 py-3 backdrop-blur-xl">
          <div className="marquee flex w-max gap-10 whitespace-nowrap text-lg">
            {[...reviews, ...reviews].map((p, i) => (
              <span key={i} className="flex items-center gap-2">
                <span className="h-2 w-2 rounded-full" style={{ background: COLORS[catOf(p)] ?? "#fff" }} />
                <span className="italic">“{p.review}”</span>
                <b>— {p.author}</b>
              </span>
            ))}
          </div>
        </div>
      )}
    </main>
  );
}
