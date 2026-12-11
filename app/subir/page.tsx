"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { createClient } from "@/lib/supabase/client";
import { shrinkImage } from "@/lib/image";
import { useRoom } from "@/lib/use-room";
import type { Photo } from "@/lib/types";
import { KaleiWordmark } from "@/components/kalei-wordmark";
import { KaleiBackdrop } from "@/components/kalei-backdrop";
import { GuestStack } from "@/components/guest-stack";
import { Confetti } from "@/components/confetti";

type State = "idle" | "sending" | "done" | "error";
type Picked = { id: string; file: File; url: string };
type Upload = { id: string; preview: string } & Partial<Pick<Photo, "caption" | "category" | "score" | "status">>;

const ACCEPT = "image/jpeg,image/png,image/webp,image/heic,image/heif";
const OK_TYPES = new Set(ACCEPT.split(","));
const MAX = 10;
const IDEAS = ["Lo mejor fue ", "Aprendí que ", "No puedo creer que ", "Estamos construyendo "];

function isPhoto(f: File) {
  if (OK_TYPES.has(f.type)) return true;
  return !f.type && /\.(jpe?g|png|webp|heic|heif)$/i.test(f.name);
}

export default function Subir() {
  const [name, setName] = useState("");
  const [review, setReview] = useState("");
  const [picked, setPicked] = useState<Picked[]>([]);
  const [active, setActive] = useState(0);
  const [state, setState] = useState<State>("idle");
  const [sent, setSent] = useState(0);
  const [uploads, setUploads] = useState<Upload[]>([]);
  const [notice, setNotice] = useState("");
  const [dragging, setDragging] = useState(false);
  const [stats, setStats] = useState({ photos: 0, people: new Set<string>() });

  const guests = useRoom({ role: "guest", name: name.trim() || undefined, status: state === "sending" ? "uploading" : "idle", count: picked.length });

  useEffect(() => {
    setName(localStorage.getItem("kalei:name") ?? "");
    const sb = createClient();
    sb.from("photos").select("author").limit(2000).then(({ data }) => {
      if (data) setStats({ photos: data.length, people: new Set(data.map((d) => d.author.trim().toLowerCase())) });
    });
    const ch = sb
      .channel("subir")
      .on("postgres_changes", { event: "*", schema: "public", table: "photos" }, (payload) => {
        const row = payload.new as Photo;
        if (!row?.id) return;
        if (payload.eventType === "INSERT")
          setStats((s) => ({ photos: s.photos + 1, people: new Set([...s.people, row.author.trim().toLowerCase()]) }));
        setUploads((prev) => prev.map((u) => (u.id === row.id ? { ...u, caption: row.caption, category: row.category, score: row.score, status: row.status } : u)));
      })
      .subscribe();
    return () => {
      sb.removeChannel(ch);
    };
  }, []);

  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(""), 3200);
    return () => clearTimeout(t);
  }, [notice]);

  function addFiles(list: FileList | null | undefined) {
    const arr = Array.from(list ?? []);
    if (!arr.length) return;
    const good = arr.filter(isPhoto);
    const bad = arr.length - good.length;
    const room = MAX - picked.length;
    const take = good.slice(0, Math.max(0, room));
    if (bad) setNotice(`Solo fotos 📸 — ${bad === 1 ? "ese archivo no es una foto" : `${bad} archivos no eran fotos`}`);
    else if (good.length > take.length) setNotice(`Máximo ${MAX} fotos por envío`);
    if (!take.length) return;
    setActive(picked.length);
    setPicked((prev) => [...prev, ...take.map((file) => ({ id: crypto.randomUUID(), file, url: URL.createObjectURL(file) }))]);
  }

  function remove(id: string) {
    setPicked((prev) => {
      const p = prev.find((x) => x.id === id);
      if (p) URL.revokeObjectURL(p.url);
      const next = prev.filter((x) => x.id !== id);
      setActive((a) => Math.max(0, Math.min(a, next.length - 1)));
      return next;
    });
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim() || picked.length === 0) return;
    localStorage.setItem("kalei:name", name.trim());
    setState("sending");
    setSent(0);
    setUploads([]);
    const sb = createClient();
    try {
      for (const p of picked) {
        const blob = await shrinkImage(p.file);
        const type = OK_TYPES.has(blob.type) && blob.type !== "image/heic" && blob.type !== "image/heif" ? blob.type : "image/jpeg";
        const ext = type === "image/png" ? "png" : type === "image/webp" ? "webp" : "jpg";
        const path = `${crypto.randomUUID()}.${ext}`;
        const up = await sb.storage.from("photos").upload(path, blob, { contentType: type });
        if (up.error) throw up.error;
        const url = sb.storage.from("photos").getPublicUrl(path).data.publicUrl;
        const { data, error } = await sb
          .from("photos")
          .insert({ author: name.trim(), review: review.trim() || null, path, url })
          .select("id")
          .single();
        if (error) throw error;
        setUploads((prev) => [...prev, { id: data.id, preview: p.url, status: "pending" }]);
        // La IA cataloga en segundo plano: la foto ya está en el muro.
        sb.functions.invoke("catalog", { body: { id: data.id } }).catch(() => {});
        setSent((n) => n + 1);
      }
      setPicked([]);
      setActive(0);
      setReview("");
      setState("done");
    } catch (err) {
      console.error(err);
      setState("error");
    }
  }

  const cur = picked[active];
  const others = guests.filter((g) => g.name.toLowerCase() !== name.trim().toLowerCase());

  return (
    <main className="relative mx-auto flex min-h-dvh max-w-md flex-col gap-5 px-5 pb-28 pt-7"
      onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => { e.preventDefault(); setDragging(false); if (state !== "sending") addFiles(e.dataTransfer.files); }}>
      <KaleiBackdrop dim={80} />

      <header className="flex flex-col gap-3">
        <KaleiWordmark as="h1" className="text-[2.6rem]" />
        <div className="flex items-center justify-between gap-3 rounded-2xl border border-white/10 bg-black/40 px-3 py-2 backdrop-blur">
          <p className="text-sm text-white/75">
            <span className="mr-1.5 inline-block h-2 w-2 animate-pulse rounded-full bg-red-500 align-middle" />
            <b className="text-white tabular-nums">{stats.photos}</b> fotos · <b className="text-white tabular-nums">{Math.max(guests.length, 1)}</b> conectados
          </p>
          <GuestStack guests={guests} max={6} size={28} />
        </div>
      </header>

      <div className="pointer-events-none fixed inset-x-0 top-4 z-50 flex justify-center px-4" role="status" aria-live="polite">
        <AnimatePresence>
          {notice && (
            <motion.p key={notice} className="rounded-full bg-[#FFD23F] px-4 py-2 text-center text-sm font-black text-black shadow-xl"
              initial={{ y: -40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -40, opacity: 0 }}>
              {notice}
            </motion.p>
          )}
        </AnimatePresence>
      </div>

      <AnimatePresence mode="wait">
        {state === "done" ? (
          <motion.div key="done" className="relative flex flex-col items-center gap-5 rounded-3xl border border-white/10 bg-white/5 p-6 text-center backdrop-blur"
            initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }}>
            <Confetti />
            <p className="font-display text-3xl">¡Listo, {name}! Ya estás en el muro 🎉</p>
            <div className="flex w-full flex-col gap-3">
              {uploads.map((u) => (
                <div key={u.id} className="flex items-center gap-3 rounded-2xl bg-black/40 p-2 text-left">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={u.preview} alt="" className="h-16 w-16 shrink-0 rounded-xl object-cover" />
                  <div className="min-w-0 flex-1">
                    {u.caption ? (
                      <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }}>
                        <p className="text-xs font-bold uppercase tracking-wide text-[#2EC4B6]">✨ La IA dice · {u.category}</p>
                        <p className="font-bold leading-tight">{u.caption}</p>
                      </motion.div>
                    ) : u.status === "failed" ? (
                      <p className="font-semibold text-white/80">¡Ya está en el muro!</p>
                    ) : (
                      <p className="animate-pulse font-semibold text-white/70">✨ La IA está mirando tu foto…</p>
                    )}
                  </div>
                </div>
              ))}
            </div>
            <button onClick={() => setState("idle")} className="w-full rounded-2xl bg-white px-6 py-4 text-lg font-black text-black active:scale-95">Subir más fotos</button>
            <Link href="/muro" className="font-semibold text-white/70 underline">Ver el muro en vivo</Link>
          </motion.div>
        ) : (
          <motion.form key="form" id="subir" onSubmit={submit} className="flex flex-col gap-5" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
            <label className="flex flex-col gap-2">
              <span className="text-sm font-bold text-white/70">1 · Tu nombre</span>
              <input value={name} onChange={(e) => setName(e.target.value)} maxLength={60} required placeholder="María" autoComplete="given-name"
                className="rounded-2xl border border-white/15 bg-black/40 px-4 py-3.5 text-lg outline-none backdrop-blur focus:border-white/60" />
            </label>

            <div className="flex flex-col gap-2">
              <span className="text-sm font-bold text-white/70">2 · Tus fotos <span className="font-semibold text-white/40">(solo fotos, hasta {MAX})</span></span>

              {cur ? (
                <>
                  <div className="relative aspect-[4/5] overflow-hidden rounded-3xl bg-black shadow-2xl ring-1 ring-white/15">
                    <AnimatePresence mode="popLayout" initial={false}>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <motion.img key={cur.id} src={cur.url} alt="Preview de tu foto" className="absolute inset-0 h-full w-full object-cover"
                        initial={{ opacity: 0, scale: 1.08 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.96 }} transition={{ duration: 0.35 }} />
                    </AnimatePresence>
                    <span className="absolute left-3 top-3 rounded-full bg-black/60 px-3 py-1 text-xs font-bold backdrop-blur">✨ La IA la cataloga al subir</span>
                    <button type="button" aria-label="Quitar esta foto" onClick={() => remove(cur.id)}
                      className="absolute right-3 top-3 flex h-9 w-9 items-center justify-center rounded-full bg-black/70 font-black backdrop-blur active:scale-90">✕</button>
                    {picked.length > 1 && (
                      <span className="absolute right-3 top-14 rounded-full bg-black/60 px-2.5 py-0.5 text-xs font-bold tabular-nums">{active + 1}/{picked.length}</span>
                    )}
                    <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/95 via-black/50 to-transparent p-4 pt-20">
                      {review.trim() && <p className="mb-1 text-lg font-semibold italic leading-snug">“{review.trim()}”</p>}
                      <p className="text-sm font-bold text-white/80">— {name.trim() || "Tu nombre"}</p>
                    </div>
                  </div>
                  <p className="text-center text-xs font-semibold text-white/50">Así se verá en el muro</p>
                  <div className="flex gap-2 overflow-x-auto pb-1">
                    {picked.map((p, i) => (
                      <button key={p.id} type="button" onClick={() => setActive(i)} aria-label={`Ver foto ${i + 1}`}
                        className={`relative h-16 w-16 shrink-0 overflow-hidden rounded-xl transition ${i === active ? "ring-2 ring-white ring-offset-2 ring-offset-[#0b0b12]" : "opacity-60"}`}>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={p.url} alt="" className="h-full w-full object-cover" />
                      </button>
                    ))}
                    {picked.length < MAX && (
                      <label className="flex h-16 w-16 shrink-0 cursor-pointer items-center justify-center rounded-xl border-2 border-dashed border-white/30 text-2xl font-black text-white/70 active:scale-95">
                        +
                        <input type="file" accept={ACCEPT} multiple className="hidden" onChange={(e) => { addFiles(e.target.files); e.target.value = ""; }} />
                      </label>
                    )}
                  </div>
                </>
              ) : (
                <div className={`relative overflow-hidden rounded-3xl p-[2px] transition ${dragging ? "scale-[1.02]" : ""}`}>
                  <div className="spin-slow absolute inset-[-60%]" style={{ background: "conic-gradient(from 0deg, #FF3D7F, #FF9F1C, #FFD23F, #2EC4B6, #3A86FF, #8338EC, #FF3D7F)", animationDuration: "8s" }} />
                  <div className="relative flex flex-col gap-4 rounded-[calc(1.5rem-2px)] bg-[#0b0b12]/95 p-5">
                    <p className="text-center font-display text-2xl">{dragging ? "Suelta tus fotos aquí" : "¿Qué estás viviendo?"}</p>
                    <div className="grid grid-cols-2 gap-3">
                      <label className="flex cursor-pointer flex-col items-center gap-1 rounded-2xl bg-gradient-to-br from-[#FF3D7F] to-[#FF9F1C] p-5 text-center font-black text-black shadow-lg shadow-[#FF3D7F]/30 active:scale-95">
                        <span className="text-4xl">📷</span>
                        Tomar foto
                        <input type="file" accept={ACCEPT} capture="environment" className="hidden" onChange={(e) => { addFiles(e.target.files); e.target.value = ""; }} />
                      </label>
                      <label className="flex cursor-pointer flex-col items-center gap-1 rounded-2xl bg-gradient-to-br from-[#3A86FF] to-[#8338EC] p-5 text-center font-black shadow-lg shadow-[#3A86FF]/30 active:scale-95">
                        <span className="text-4xl">🖼️</span>
                        Galería
                        <input type="file" accept={ACCEPT} multiple className="hidden" onChange={(e) => { addFiles(e.target.files); e.target.value = ""; }} />
                      </label>
                    </div>
                    <p className="text-center text-xs text-white/50">JPG, PNG, WebP o HEIC · también puedes arrastrarlas aquí</p>
                  </div>
                </div>
              )}
            </div>

            <label className="flex flex-col gap-2">
              <span className="text-sm font-bold text-white/70">3 · ¿Qué está pasando? <span className="font-semibold text-white/40">(opcional)</span></span>
              <div className="flex flex-wrap gap-2">
                {IDEAS.map((idea) => (
                  <button key={idea} type="button" onClick={() => setReview(idea)}
                    className="rounded-full border border-white/15 bg-white/5 px-3 py-1 text-sm font-semibold text-white/80 active:scale-95">
                    {idea}…
                  </button>
                ))}
              </div>
              <textarea value={review} onChange={(e) => setReview(e.target.value)} maxLength={280} rows={2} placeholder="Lo mejor fue el café"
                className="rounded-2xl border border-white/15 bg-black/40 px-4 py-3 text-lg outline-none backdrop-blur focus:border-white/60" />
            </label>

            {others.length > 0 && (
              <p className="text-center text-sm text-white/60">
                {others.slice(0, 3).map((g) => g.name).join(", ")}{others.length > 3 ? ` y ${others.length - 3} más` : ""} también {others.length === 1 ? "está" : "están"} aquí 👋
              </p>
            )}
            {state === "error" && <p className="text-center text-sm font-semibold text-amber-300">No se pudo subir. Revisa tu conexión e intenta otra vez.</p>}
          </motion.form>
        )}
      </AnimatePresence>

      {state !== "done" && (
        <div className="fixed inset-x-0 bottom-0 z-40 mx-auto max-w-md px-5 pb-5 pt-3">
          <button form="subir" disabled={state === "sending" || !picked.length || !name.trim()}
            className="relative w-full overflow-hidden rounded-2xl bg-white px-6 py-4 text-lg font-black text-black shadow-2xl shadow-black/60 transition active:scale-95 disabled:opacity-40">
            {state === "sending" && (
              <motion.span className="absolute inset-y-0 left-0 bg-gradient-to-r from-[#2EC4B6] to-[#FFD23F]"
                animate={{ width: `${((sent + 0.5) / Math.max(picked.length, 1)) * 100}%` }} transition={{ duration: 0.4 }} />
            )}
            <span className="relative">
              {state === "sending"
                ? `Subiendo ${Math.min(sent + 1, picked.length)} de ${picked.length}…`
                : !name.trim() ? "Escribe tu nombre" : !picked.length ? "Elige al menos una foto"
                : picked.length > 1 ? `Subir ${picked.length} fotos al muro ▶` : "Subir al muro ▶"}
            </span>
          </button>
        </div>
      )}
    </main>
  );
}
