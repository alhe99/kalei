"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { createClient } from "@/lib/supabase/client";
import type { Recap } from "@/lib/types";
import { Reel } from "@/components/reel";
import { KaleiLogo } from "@/components/kalei-logo";
import { KaleiBackdrop } from "@/components/kalei-backdrop";
import { ShareRecap } from "@/components/share-recap";
import { Skeleton } from "@/components/skeleton";

export default function RecapPage() {
  const [recap, setRecap] = useState<Recap | null>(null);
  const [loading, setLoading] = useState(false);
  const [ready, setReady] = useState(false);
  const [step, setStep] = useState(0);
  const [count, setCount] = useState(0);
  const [msg, setMsg] = useState("");
  const [copied, setCopied] = useState(false);
  const stage = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const sb = createClient();
    sb.from("recaps").select("*").order("created_at", { ascending: false }).limit(1)
      .then(({ data }) => {
        if (data?.[0]) setRecap(data[0] as Recap);
        setReady(true);
      });
    sb.from("photos").select("id", { count: "exact", head: true }).then(({ count }) => setCount(count ?? 0));
    const ch = sb
      .channel("recaps")
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "recaps" }, (p) => setRecap(p.new as Recap))
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "photos" }, () => setCount((c) => c + 1))
      .subscribe();
    return () => {
      sb.removeChannel(ch);
    };
  }, []);

  useEffect(() => {
    if (!loading) return;
    setStep(0);
    const t = setInterval(() => setStep((s) => Math.min(s + 1, 3)), 2200);
    return () => clearInterval(t);
  }, [loading]);

  const steps = [`Mirando ${count} fotos…`, "Eligiendo los mejores momentos…", "Ordenando la historia…", "Escribiendo el guion…"];

  async function generate() {
    setLoading(true);
    setMsg("");
    const { data, error } = await createClient().functions.invoke("recap", { body: {} });
    setLoading(false);
    if (error || !data?.id) {
      let text = "No se pudo armar el recap. Intenta otra vez.";
      try {
        const body = await (error as { context?: Response })?.context?.json();
        if (body?.error) text = body.error;
      } catch {}
      setMsg(text);
      return;
    }
    setRecap(data as Recap);
  }

  async function copy() {
    if (!recap) return;
    await navigator.clipboard.writeText(recap.post);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  function fullscreen() {
    stage.current?.requestFullscreen?.().catch(() => {});
  }

  return (
    <main className="relative flex min-h-dvh flex-col items-center gap-8 px-6 py-8 lg:flex-row lg:items-center lg:justify-center lg:gap-14">
      <KaleiBackdrop dim={72} />
      <div ref={stage} className="flex h-[88dvh] items-center justify-center bg-transparent [&:fullscreen]:h-dvh [&:fullscreen]:w-screen [&:fullscreen]:bg-[#0b0b12]">
        <AnimatePresence mode="wait">
          {loading ? (
            <motion.div key="loading" className="flex aspect-[9/16] h-full max-h-[88dvh] flex-col items-center justify-center gap-8 overflow-hidden rounded-[2rem] bg-[#15151f] p-8 text-center"
              initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 1.05 }}>
              <motion.div animate={{ rotate: 360 }} transition={{ repeat: Infinity, duration: 2.4, ease: "linear" }}>
                <KaleiLogo className="h-24 w-24" />
              </motion.div>
              <div className="flex flex-col gap-3">
                {steps.map((s, i) => (
                  <motion.p key={s} className="text-xl font-bold" initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: i <= step ? (i === step ? 1 : 0.45) : 0, x: i <= step ? 0 : -20 }} transition={{ duration: 0.4 }}>
                    {s}
                  </motion.p>
                ))}
              </div>
            </motion.div>
          ) : !ready ? (
            <motion.div key="skel" className="skel relative aspect-[9/16] h-full max-h-[88dvh] rounded-[2rem]" role="status" aria-label="Cargando recap"
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <div className="absolute inset-x-3 top-3 flex gap-1">
                {Array.from({ length: 6 }).map((_, i) => <span key={i} className="h-1 flex-1 rounded-full bg-white/15" />)}
              </div>
              <div className="absolute inset-x-6 bottom-10 flex flex-col gap-3">
                <span className="h-9 w-4/5 rounded-lg bg-white/10" />
                <span className="h-9 w-3/5 rounded-lg bg-white/10" />
              </div>
            </motion.div>
          ) : recap ? (
            <motion.div key={recap.id} className="h-full" initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }}>
              <Reel recap={recap} />
            </motion.div>
          ) : (
            <motion.div key="empty" className="flex aspect-[9/16] h-full max-h-[88dvh] flex-col items-center justify-center gap-4 rounded-[2rem] bg-[#15151f] p-8 text-center text-white/70"
              initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
              <KaleiLogo className="h-20 w-20" />
              <p className="text-xl font-semibold">Aún no hay recap. Presiona el botón y la IA lo dirige.</p>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <aside className="flex w-full max-w-md flex-col gap-5">
        <div className="flex items-center gap-3">
          <KaleiLogo className="h-14 w-14" />
          <div>
            {ready ? <h1 className="font-display text-4xl leading-none">{recap?.title ?? "Kalei Recap"}</h1> : <Skeleton className="h-10 w-64" />}
            <p className="mt-1 font-semibold text-white/60">La IA no edita video, dirige.</p>
          </div>
        </div>

        <button onClick={generate} disabled={loading || !ready}
          className="rounded-2xl bg-[#FF3D7F] px-6 py-4 text-lg font-black text-[#0b0b12] transition hover:bg-[#ff5a92] active:scale-95 disabled:opacity-60">
          {loading ? "La IA está dirigiendo tu recap…" : recap ? "Armar otro recap" : "Armar el recap"}
        </button>
        {recap && !loading && (
          <button onClick={fullscreen} className="rounded-2xl bg-[#15151f] px-6 py-3 font-bold transition hover:bg-[#1f1f2c]">
            Pantalla completa
          </button>
        )}
        {msg && <p className="text-sm font-semibold text-amber-300">{msg}</p>}

        {recap && (
          <div className="flex flex-col gap-3 rounded-3xl bg-[#15151f] p-5">
            <p className="text-sm font-semibold text-white/60">Post para redes</p>
            <p className="whitespace-pre-line text-lg leading-snug">{recap.post}</p>
            <button onClick={copy} className="self-start rounded-xl bg-white px-4 py-2 font-black text-black active:scale-95">
              {copied ? "Copiado" : "Copiar post"}
            </button>
          </div>
        )}

        {recap && !loading && <ShareRecap recap={recap} />}

        <Link href="/muro" className="font-semibold text-white/60 underline">← Volver al muro</Link>
      </aside>
    </main>
  );
}
