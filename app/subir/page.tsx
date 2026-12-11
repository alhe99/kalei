"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { createClient } from "@/lib/supabase/client";
import { shrinkImage } from "@/lib/image";
import type { Photo } from "@/lib/types";
import { KaleiLogo } from "@/components/kalei-logo";
import { KaleiBackdrop } from "@/components/kalei-backdrop";
import { Confetti } from "@/components/confetti";

type State = "idle" | "sending" | "done" | "error";
type Upload = { id: string; preview: string } & Partial<Pick<Photo, "caption" | "category" | "score" | "status">>;

const IDEAS = ["Lo mejor fue ", "Aprendí que ", "No puedo creer que ", "Estamos construyendo "];

export default function Subir() {
  const [name, setName] = useState("");
  const [review, setReview] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [state, setState] = useState<State>("idle");
  const [sent, setSent] = useState(0);
  const [uploads, setUploads] = useState<Upload[]>([]);
  const [stats, setStats] = useState({ photos: 0, people: new Set<string>() });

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

  const previews = useMemo(() => files.map((f) => URL.createObjectURL(f)), [files]);

  function addFiles(list: FileList | null) {
    if (list?.length) setFiles((prev) => [...prev, ...Array.from(list)].slice(0, 10));
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim() || files.length === 0) return;
    localStorage.setItem("kalei:name", name.trim());
    setState("sending");
    setSent(0);
    setUploads([]);
    const sb = createClient();
    try {
      for (const [i, f] of files.entries()) {
        const blob = await shrinkImage(f);
        const type = blob.type || "image/jpeg";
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
        setUploads((prev) => [...prev, { id: data.id, preview: previews[i], status: "pending" }]);
        // La IA cataloga en segundo plano: la foto ya está en el muro.
        sb.functions.invoke("catalog", { body: { id: data.id } }).catch(() => {});
        setSent((n) => n + 1);
      }
      setFiles([]);
      setReview("");
      setState("done");
    } catch (err) {
      console.error(err);
      setState("error");
    }
  }

  return (
    <main className="relative mx-auto flex min-h-dvh max-w-md flex-col gap-6 px-5 pb-10 pt-8">
      <KaleiBackdrop dim={78} />
      <header className="flex items-center gap-3">
        <motion.div initial={{ rotate: -90, scale: 0.5 }} animate={{ rotate: 0, scale: 1 }} transition={{ type: "spring", stiffness: 200, damping: 14 }}>
          <KaleiLogo className="h-14 w-14" />
        </motion.div>
        <div>
          <h1 className="bg-gradient-to-r from-[#FF3D7F] via-[#FFD23F] to-[#2EC4B6] bg-clip-text text-3xl font-black leading-none text-transparent">Kalei Recap</h1>
          <p className="mt-1 text-sm text-white/70">
            <span className="mr-1.5 inline-block h-2 w-2 animate-pulse rounded-full bg-red-500 align-middle" />
            Ya van <b className="text-white tabular-nums">{stats.photos}</b> fotos de <b className="text-white tabular-nums">{stats.people.size}</b> personas
          </p>
        </div>
      </header>

      <AnimatePresence mode="wait">
        {state === "done" ? (
          <motion.div key="done" className="relative flex flex-col items-center gap-5 rounded-3xl border border-white/10 bg-white/5 p-6 text-center backdrop-blur"
            initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }}>
            <Confetti />
            <p className="text-2xl font-black">¡Listo, {name}! Ya estás en el muro 🎉</p>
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
            <button onClick={() => setState("idle")} className="w-full rounded-2xl bg-white px-6 py-4 text-lg font-black text-black active:scale-95">Subir otra</button>
            <Link href="/muro" className="font-semibold text-white/70 underline">Ver el muro en vivo</Link>
          </motion.div>
        ) : (
          <motion.form key="form" onSubmit={submit} className="flex flex-col gap-5" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
            <label className="flex flex-col gap-2">
              <span className="text-sm font-bold text-white/70">Tu nombre</span>
              <input value={name} onChange={(e) => setName(e.target.value)} maxLength={60} required placeholder="María" autoComplete="given-name"
                className="rounded-2xl border border-white/15 bg-black/40 px-4 py-3.5 text-lg outline-none backdrop-blur focus:border-white/60" />
            </label>

            {previews.length > 0 && (
              <div className="grid grid-cols-3 gap-2">
                <AnimatePresence>
                  {previews.map((src, i) => (
                    <motion.div key={src} className="relative" initial={{ scale: 0.5, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.5, opacity: 0 }}>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={src} alt="" className="aspect-square w-full rounded-xl object-cover" />
                      <button type="button" aria-label="Quitar foto" onClick={() => setFiles((f) => f.filter((_, j) => j !== i))}
                        className="absolute right-1 top-1 flex h-7 w-7 items-center justify-center rounded-full bg-black/70 text-sm font-bold">✕</button>
                    </motion.div>
                  ))}
                </AnimatePresence>
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <label className="flex cursor-pointer flex-col items-center gap-1 rounded-3xl bg-gradient-to-br from-[#FF3D7F] to-[#FF9F1C] p-5 text-center font-black shadow-lg shadow-[#FF3D7F]/30 active:scale-95">
                <span className="text-4xl">📷</span>
                Tomar foto
                <input type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => addFiles(e.target.files)} />
              </label>
              <label className="flex cursor-pointer flex-col items-center gap-1 rounded-3xl bg-gradient-to-br from-[#3A86FF] to-[#8338EC] p-5 text-center font-black shadow-lg shadow-[#3A86FF]/30 active:scale-95">
                <span className="text-4xl">🖼️</span>
                Galería
                <input type="file" accept="image/*" multiple className="hidden" onChange={(e) => addFiles(e.target.files)} />
              </label>
            </div>

            <label className="flex flex-col gap-2">
              <span className="text-sm font-bold text-white/70">¿Qué está pasando? (opcional)</span>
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

            {state === "error" && <p className="text-sm font-semibold text-amber-300">No se pudo subir. Revisa tu conexión e intenta otra vez.</p>}

            <button disabled={state === "sending" || !files.length || !name.trim()}
              className="relative overflow-hidden rounded-2xl bg-white px-6 py-4 text-lg font-black text-black transition active:scale-95 disabled:opacity-40">
              {state === "sending" && (
                <motion.span className="absolute inset-y-0 left-0 bg-gradient-to-r from-[#2EC4B6] to-[#FFD23F]"
                  animate={{ width: `${((sent + 0.5) / files.length) * 100}%` }} transition={{ duration: 0.4 }} />
              )}
              <span className="relative">
                {state === "sending" ? `Subiendo ${Math.min(sent + 1, files.length)} de ${files.length}…` : files.length > 1 ? `Subir ${files.length} fotos al muro` : "Subir al muro"}
              </span>
            </button>
          </motion.form>
        )}
      </AnimatePresence>
    </main>
  );
}
