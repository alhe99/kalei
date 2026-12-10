"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { shrinkImage } from "@/lib/image";
import { KaleiLogo } from "@/components/kalei-logo";

type State = "idle" | "sending" | "done" | "error";

export default function Subir() {
  const [name, setName] = useState("");
  const [review, setReview] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [state, setState] = useState<State>("idle");
  const [sent, setSent] = useState(0);

  useEffect(() => setName(localStorage.getItem("kalei:name") ?? ""), []);
  const previews = useMemo(() => files.map((f) => URL.createObjectURL(f)), [files]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim() || files.length === 0) return;
    localStorage.setItem("kalei:name", name.trim());
    setState("sending");
    setSent(0);
    const sb = createClient();
    try {
      for (const f of files) {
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
    <main className="mx-auto flex min-h-dvh max-w-md flex-col gap-6 px-5 py-8">
      <header className="flex items-center gap-3">
        <KaleiLogo className="h-10 w-10" />
        <div>
          <h1 className="text-2xl font-black leading-none">Kalei Recap</h1>
          <p className="text-sm text-white/60">Sube lo que estás viviendo</p>
        </div>
      </header>

      {state === "done" ? (
        <div className="flex flex-col items-center gap-4 rounded-3xl bg-white/5 p-8 text-center">
          <p className="text-5xl">🎉</p>
          <p className="text-xl font-bold">¡Listo, {name}! Ya estás en el muro.</p>
          <p className="text-white/60">La IA está mirando tu foto para contarla en el recap.</p>
          <button onClick={() => setState("idle")} className="w-full rounded-2xl bg-white px-6 py-4 text-lg font-bold text-black">Subir otra</button>
          <Link href="/muro" className="text-white/70 underline">Ver el muro</Link>
        </div>
      ) : (
        <form onSubmit={submit} className="flex flex-col gap-5">
          <label className="flex flex-col gap-2">
            <span className="text-sm font-semibold text-white/70">Tu nombre</span>
            <input value={name} onChange={(e) => setName(e.target.value)} maxLength={60} required placeholder="María"
              className="rounded-2xl border border-white/15 bg-white/5 px-4 py-3 text-lg outline-none focus:border-white/50" />
          </label>

          <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-3xl border-2 border-dashed border-white/20 bg-white/5 p-6 text-center">
            {previews.length ? (
              <div className="grid w-full grid-cols-3 gap-2">
                {previews.map((src) => (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img key={src} src={src} alt="" className="aspect-square w-full rounded-xl object-cover" />
                ))}
              </div>
            ) : (
              <>
                <span className="text-4xl">📸</span>
                <span className="text-lg font-bold">Toma o elige fotos</span>
                <span className="text-sm text-white/50">Puedes elegir varias</span>
              </>
            )}
            <input type="file" accept="image/*" multiple className="hidden"
              onChange={(e) => setFiles(Array.from(e.target.files ?? []))} />
          </label>

          <label className="flex flex-col gap-2">
            <span className="text-sm font-semibold text-white/70">¿Qué está pasando? (opcional)</span>
            <textarea value={review} onChange={(e) => setReview(e.target.value)} maxLength={280} rows={2}
              placeholder="Lo mejor fue el café"
              className="rounded-2xl border border-white/15 bg-white/5 px-4 py-3 text-lg outline-none focus:border-white/50" />
          </label>

          {state === "error" && <p className="text-sm text-red-400">No se pudo subir. Revisa tu conexión e intenta otra vez.</p>}

          <button disabled={state === "sending" || !files.length || !name.trim()}
            className="rounded-2xl bg-white px-6 py-4 text-lg font-bold text-black disabled:opacity-40">
            {state === "sending" ? `Subiendo ${sent + 1} de ${files.length}…` : "Subir al muro"}
          </button>
        </form>
      )}
    </main>
  );
}
