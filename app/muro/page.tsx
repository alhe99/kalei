"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { AnimatePresence, LayoutGroup, motion } from "motion/react";
import { QRCodeSVG } from "qrcode.react";
import { createClient } from "@/lib/supabase/client";
import type { Photo } from "@/lib/types";
import { KaleiWordmark } from "@/components/kalei-wordmark";
import { GuestStack } from "@/components/guest-stack";
import { colorFor, useRoom } from "@/lib/use-room";

// Capa WebGL (caleidoscopio vivo + entrada de fotos); solo en cliente, con fallback al CSS de siempre.
const MuroGL = dynamic(() => import("@/components/muro-gl/muro-gl"), { ssr: false });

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
// Un fragmento de caleidoscopio por tile vacío: triángulos chicos en distintas esquinas.
const SHARDS = [
  "0,0 38,0 0,38",
  "100,0 100,38 62,0",
  "100,100 62,100 100,62",
  "0,100 0,62 38,100",
  "100,0 100,30 70,0",
  "0,0 30,0 0,30",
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
  const [loaded, setLoaded] = useState(false);
  const [origin, setOrigin] = useState("");
  const [aspects, setAspects] = useState<Record<string, number>>({});
  const [queue, setQueue] = useState<Photo[]>([]);
  const [filter, setFilter] = useState<string | null>(null);
  const [spot, setSpot] = useState<string | null>(null);
  const [vp, setVp] = useState({ w: 1920, h: 1080 });
  const [gl, setGl] = useState(false);
  const guests = useRoom({ role: "wall" });
  const uploading = guests.filter((g) => g.uploading);

  useEffect(() => {
    // ?gl=0 fuerza el muro sin WebGL (máquinas sin GPU decente).
    const off = new URLSearchParams(window.location.search).get("gl") === "0";
    setGl(!off && !!document.createElement("canvas").getContext("webgl2"));
  }, []);
  const glFail = useCallback(() => setGl(false), []);

  useEffect(() => {
    setOrigin(window.location.origin);
    const onResize = () => setVp({ w: window.innerWidth, h: window.innerHeight });
    onResize();
    window.addEventListener("resize", onResize);
    const sb = createClient();
    sb.from("photos").select("*").order("created_at", { ascending: false }).limit(400)
      .then(({ data }) => {
        if (data) setPhotos((prev) => merge(prev, data as Photo[]));
        setLoaded(true);
      });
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
  const popFeatured = useCallback((id: string) => setQueue((q) => (q[0]?.id === id ? q.slice(1) : q)), []);
  useEffect(() => {
    if (!featured) return;
    // Con WebGL la animación avisa cuando termina; el timeout es solo red de seguridad.
    const t = setTimeout(() => popFeatured(featured.id), gl ? 7000 : 3400);
    return () => clearTimeout(t);
  }, [featured, gl, popFeatured]);

  // ?demo=1 repite la entrada en grande con fotos existentes, para probar sin subir nada.
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("demo") !== "1" || !photos.length) return;
    const t = setInterval(() => setQueue((q) => (q.length ? q : [photos[Math.floor(Math.random() * photos.length)]])), 9000);
    return () => clearInterval(t);
  }, [photos]);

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
  const spotUrl = useMemo(() => photos.find((p) => p.id === spot)?.url ?? photos[0]?.url ?? null, [photos, spot]);
  const arrival = useMemo(() => (live ? { id: live.id, url: live.url, color: colorFor(live.author) } : null), [live?.id, live?.url, live?.author]); // eslint-disable-line react-hooks/exhaustive-deps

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
  const reviews = useMemo(() => {
    const seen = new Set<string>();
    return photos.filter((p) => {
      const k = `${p.author.trim().toLowerCase()}|${p.review?.trim().toLowerCase()}`;
      if (!p.review || seen.has(k)) return false;
      seen.add(k);
      return true;
    }).slice(0, 30);
  }, [photos]);
  const cellPx = vp.w < 640 ? 120 : photos.length <= 12 ? 190 : photos.length <= 30 ? 165 : 140;
  const cell = `${cellPx}px`;
  const cols = Math.max(2, Math.floor((vp.w - 32 + 8) / (cellPx + 8)));
  const rows = Math.max(2, Math.ceil((vp.h - 150) / (cellPx + 8)));
  const cellsUsed = tiles.reduce((n, p) => n + (spanOf(p, aspects[p.id]).includes("col-span-2 row-span-2") ? 4 : spanOf(p, aspects[p.id]) ? 2 : 1), 0);
  const fillers = filter || !loaded ? 0 : Math.max(0, cols * rows - cellsUsed);

  return (
    <main className="relative min-h-dvh overflow-hidden pb-20">
      <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 bg-[#0b0b12]" />
      {gl && <MuroGL spotUrl={spotUrl} arrival={arrival} onArrivalDone={popFeatured} onFail={glFail} />}

      <motion.header animate={{ opacity: gl && live ? 0.12 : 1 }} transition={{ duration: 0.5 }}
        className="sticky top-0 z-30 flex flex-wrap items-center gap-4 bg-[#0b0b12]/70 px-6 py-4 backdrop-blur-xl">
        <div className="mr-auto">
          <KaleiWordmark as="h1" className="text-5xl" />
          <p className="mt-1 flex items-center gap-2 text-white/70">
            <span className="inline-block h-2.5 w-2.5 animate-pulse rounded-full bg-red-500" />
            En vivo · {loaded ? <b className="text-white tabular-nums">{photos.length}</b> : <span aria-hidden className="skel inline-block h-4 w-6 rounded-md align-middle" />} fotos · {loaded ? <b className="text-white tabular-nums">{people}</b> : <span aria-hidden className="skel inline-block h-4 w-6 rounded-md align-middle" />} personas{guests.length > 0 && <> · <b className="text-white tabular-nums">{guests.length}</b> conectados</>}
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
        <Link href="/recap" className="rounded-2xl bg-white px-5 py-3 text-lg font-black text-black transition hover:scale-105">Armar recap</Link>
        {origin && (
          <div className="flex items-center gap-3 rounded-2xl bg-white p-2 text-black">
            <QRCodeSVG value={`${origin}/subir`} size={88} />
            <p className="hidden w-24 text-sm font-black leading-tight xl:block">Escanea y sube tu foto</p>
          </div>
        )}
      </motion.header>

      <LayoutGroup>
        <motion.div animate={{ opacity: gl && live ? 0.06 : 1 }} transition={{ duration: 0.6 }}
          className="grid grid-flow-dense gap-2 px-4 pt-2" style={{ gridTemplateColumns: `repeat(auto-fill, minmax(${cell}, 1fr))`, gridAutoRows: cell }}>
          <AnimatePresence initial={false}>
            {tiles.filter((p) => gl || p.id !== featured?.id).map((p, i) => {
              const c = COLORS[catOf(p)] ?? "#fff";
              const isSpot = spot === p.id;
              const hidden = gl && p.id === featured?.id;
              return (
                <motion.figure key={p.id} layoutId={p.id} layout="position" data-photo-id={p.id}
                  initial={{ opacity: 0, scale: 0.5, rotate: -6 }} animate={hidden ? { opacity: 0, scale: 0.6, rotate: 0 } : { opacity: 1, scale: 1, rotate: 0 }} exit={{ opacity: 0, scale: 0.5 }}
                  transition={{ type: "spring", stiffness: 220, damping: 26 }}
                  className={`group relative overflow-hidden rounded-2xl bg-white/5 ${spanOf(p, aspects[p.id])}`}
                  style={{ boxShadow: isSpot ? `0 0 0 4px ${c}` : undefined, zIndex: isSpot ? 10 : 1 }}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {!aspects[p.id] && <div aria-hidden className="skel absolute inset-0" />}
                  <img src={p.url} alt={p.caption ?? `Foto de ${p.author}`} decoding="async"
                    onLoad={(e) => { const im = e.currentTarget; setAspects((a) => (a[p.id] ? a : { ...a, [p.id]: im.naturalWidth / im.naturalHeight })); }}
                    className={`h-full w-full object-cover transition-opacity duration-700 ${aspects[p.id] ? "opacity-100" : "opacity-0"} ${i % 2 ? "kb-alt" : "kb"}`} style={{ animationDelay: `-${(i * 3.7) % 18}s` }} />
                  <figcaption className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/95 via-black/50 to-transparent p-3 pt-14">
                    {p.caption ? (
                      <motion.p key={p.caption} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
                        className={`font-black leading-tight ${(p.score ?? 0) >= 8 ? "text-2xl" : "text-base"}`}>{p.caption}</motion.p>
                    ) : p.status === "pending" ? (
                      <div className="flex flex-col gap-1.5">
                        <p className="text-sm font-semibold text-white/70">La IA está mirando…</p>
                        <span aria-hidden className="skel block h-3.5 w-11/12 rounded-md" />
                        <span aria-hidden className="skel block h-3.5 w-2/3 rounded-md" />
                      </div>
                    ) : null}
                    <p className="mt-1.5 flex items-center gap-1.5 text-xs font-semibold text-white/80">
                      <span className="h-2 w-2 shrink-0" style={{ background: c }} />
                      {catOf(p)} · {p.author}
                      {(p.score ?? 0) >= 8 && <span className="font-black text-[#FFD23F]">· Momento top</span>}
                    </p>
                  </figcaption>
                </motion.figure>
              );
            })}
          </AnimatePresence>
          {!loaded && Array.from({ length: cols * rows }).map((_, i) => (
            <div key={`s${i}`} aria-hidden className={`skel rounded-2xl ${i === 0 || i === 5 ? "col-span-2 row-span-2" : ""}`}
              style={{ animationDelay: `${(i % 7) * 120}ms` }} />
          ))}
          {Array.from({ length: fillers }).map((_, i) => {
            const tint = PALETTE[(i * 5) % PALETTE.length];
            const invite = i % 11 === 5;
            return (
              <Link key={`f${i}`} href="/subir" aria-label="Sube tu foto"
                className="group relative overflow-hidden rounded-2xl border border-white/[0.06] bg-white/[0.025] transition-colors hover:bg-white/[0.06]">
                {!gl && (
                  <svg viewBox="0 0 100 100" aria-hidden className="twinkle absolute inset-0 h-full w-full"
                    style={{ animationDelay: `-${(i * 1.7) % 9}s`, animationDuration: `${7 + (i % 5)}s` }}>
                    <polygon points={SHARDS[i % SHARDS.length]} fill={tint} />
                  </svg>
                )}
                {invite && (
                  <span className="absolute inset-0 flex items-center justify-center px-3 text-center text-sm font-bold text-white/55 transition-colors group-hover:text-white">
                    Tu foto aquí
                  </span>
                )}
              </Link>
            );
          })}
        </motion.div>

        {/* entrada en grande de la foto nueva: con WebGL la foto se arma en el canvas y aquí solo va el texto */}
        <AnimatePresence>
          {live && gl && (
            <motion.div key={`gl-${live.id}`} className="pointer-events-none fixed inset-0 z-50 flex flex-col items-center justify-between px-10 pb-16 pt-10 text-center"
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.3 } }}>
              <motion.p className="text-5xl font-black drop-shadow-[0_4px_30px_rgba(0,0,0,0.9)]"
                initial={{ y: -40, opacity: 0, letterSpacing: "0.3em" }} animate={{ y: 0, opacity: 1, letterSpacing: "0em" }}
                transition={{ delay: 0.9, type: "spring", stiffness: 160, damping: 20 }}>
                <span style={{ color: colorFor(live.author) }}>{live.author}</span> acaba de subir
              </motion.p>
              {live.review ? (
                <motion.p className="max-w-4xl text-3xl font-bold italic drop-shadow-[0_4px_30px_rgba(0,0,0,0.9)]"
                  initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 1.6 }}>
                  “{live.review}”
                </motion.p>
              ) : <span />}
            </motion.div>
          )}
        </AnimatePresence>
        <AnimatePresence>
          {live && !gl && (
            <motion.div key={`ov-${live.id}`} className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-6 bg-[#0b0b12]/90 p-10"
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <motion.p className="text-4xl font-black" initial={{ y: -30, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.2 }}>
                {live.author} acaba de subir
              </motion.p>
              <motion.div layoutId={live.id} className="overflow-hidden rounded-3xl ring-4 ring-white"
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

      {loaded && photos.length === 0 && <p className="mt-24 text-center text-2xl text-white/60">Escanea el QR y sube la primera foto</p>}

      {/* quién está subiendo ahora (Realtime Presence) */}
      <div className="fixed bottom-20 left-6 z-40 flex flex-col gap-2">
        <AnimatePresence>
          {uploading.slice(0, 4).map((g) => (
            <motion.div key={g.name.toLowerCase()} className="flex items-center gap-3 rounded-full bg-[#1b1b26] py-2 pl-2 pr-5 text-lg font-bold shadow-2xl"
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
        <div className="fixed inset-x-0 bottom-0 z-30 overflow-hidden bg-[#15151f] py-3">
          <div className="marquee flex w-max gap-10 whitespace-nowrap text-lg">
            {[...reviews, ...reviews].map((p, i) => (
              <span key={i} className="flex items-center gap-2">
                <span className="italic">“{p.review}”</span>
                <b>{p.author}</b>
              </span>
            ))}
          </div>
        </div>
      )}
    </main>
  );
}
