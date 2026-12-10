"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { QRCodeSVG } from "qrcode.react";
import { createClient } from "@/lib/supabase/client";
import type { Photo } from "@/lib/types";
import { KaleiLogo } from "@/components/kalei-logo";

const PENDING = "Llegando ahora";

function merge(prev: Photo[], rows: Photo[]) {
  const map = new Map(prev.map((p) => [p.id, p]));
  for (const r of rows) map.set(r.id, { ...map.get(r.id), ...r });
  return [...map.values()].sort((a, b) => b.created_at.localeCompare(a.created_at));
}

export default function Muro() {
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [origin, setOrigin] = useState("");

  useEffect(() => {
    setOrigin(window.location.origin);
    const sb = createClient();
    sb.from("photos").select("*").order("created_at", { ascending: false }).limit(300)
      .then(({ data }) => data && setPhotos((prev) => merge(prev, data as Photo[])));
    const ch = sb
      .channel("muro")
      .on("postgres_changes", { event: "*", schema: "public", table: "photos" }, (payload) => {
        const row = payload.new as Photo;
        if (row?.id) setPhotos((prev) => merge(prev, [row]));
      })
      .subscribe();
    return () => {
      sb.removeChannel(ch);
    };
  }, []);

  const groups = useMemo(() => {
    const m = new Map<string, Photo[]>();
    for (const p of photos) {
      const k = p.category ?? (p.status === "pending" ? PENDING : "Momentos");
      m.set(k, [...(m.get(k) ?? []), p]);
    }
    return [...m.entries()].sort((a, b) => (a[0] === PENDING ? -1 : b[0] === PENDING ? 1 : b[1].length - a[1].length));
  }, [photos]);

  const people = useMemo(() => new Set(photos.map((p) => p.author.trim().toLowerCase())).size, [photos]);

  return (
    <main className="min-h-dvh px-6 py-6">
      <header className="sticky top-0 z-10 -mx-6 mb-6 flex items-center gap-4 bg-[#0b0b12]/85 px-6 py-4 backdrop-blur">
        <KaleiLogo className="h-14 w-14" />
        <div className="flex-1">
          <h1 className="text-4xl font-black leading-none">Kalei Recap</h1>
          <p className="mt-1 text-white/60">
            <span className="font-bold text-white">{photos.length}</span> fotos ·{" "}
            <span className="font-bold text-white">{people}</span> personas · en vivo
            <span className="ml-2 inline-block h-2 w-2 animate-pulse rounded-full bg-red-500 align-middle" />
          </p>
        </div>
        <Link href="/recap" className="rounded-2xl bg-white px-5 py-3 text-lg font-bold text-black">Armar recap ▶</Link>
        {origin && (
          <div className="flex items-center gap-3 rounded-2xl bg-white p-2 text-black">
            <QRCodeSVG value={`${origin}/subir`} size={96} />
            <p className="hidden w-28 text-sm font-bold leading-tight lg:block">Escanea y sube tu foto</p>
          </div>
        )}
      </header>

      {photos.length === 0 && (
        <p className="mt-24 text-center text-2xl text-white/50">Escanea el QR y sube la primera foto ✨</p>
      )}

      <div className="flex flex-col gap-10">
        {groups.map(([cat, list]) => (
          <section key={cat}>
            <h2 className="mb-3 text-2xl font-black">
              {cat} <span className="text-white/40">{list.length}</span>
            </h2>
            <div className="columns-2 gap-3 md:columns-4 xl:columns-6">
              <AnimatePresence initial={false}>
                {list.map((p) => (
                  <motion.figure key={p.id} layout layoutId={p.id}
                    initial={{ opacity: 0, scale: 0.6 }} animate={{ opacity: 1, scale: 1 }}
                    transition={{ type: "spring", stiffness: 260, damping: 24 }}
                    className="relative mb-3 break-inside-avoid overflow-hidden rounded-2xl bg-white/5">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={p.url} alt={p.caption ?? `Foto de ${p.author}`} className="w-full" loading="lazy" />
                    <figcaption className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 via-black/50 to-transparent p-3 pt-12">
                      {p.caption ? (
                        <motion.p initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="font-bold leading-tight">{p.caption}</motion.p>
                      ) : p.status === "pending" ? (
                        <p className="animate-pulse text-sm text-white/70">La IA está mirando…</p>
                      ) : null}
                      {p.review && <p className="mt-1 text-sm italic text-white/80">“{p.review}”</p>}
                      <p className="mt-1 text-xs text-white/60">— {p.author}</p>
                    </figcaption>
                  </motion.figure>
                ))}
              </AnimatePresence>
            </div>
          </section>
        ))}
      </div>
    </main>
  );
}
