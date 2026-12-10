"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import type { Recap } from "@/lib/types";
import { Reel } from "@/components/reel";
import { KaleiLogo } from "@/components/kalei-logo";

export default function RecapPage() {
  const [recap, setRecap] = useState<Recap | null>(null);
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState("");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const sb = createClient();
    sb.from("recaps").select("*").order("created_at", { ascending: false }).limit(1)
      .then(({ data }) => data?.[0] && setRecap(data[0] as Recap));
    const ch = sb
      .channel("recaps")
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "recaps" }, (p) => setRecap(p.new as Recap))
      .subscribe();
    return () => {
      sb.removeChannel(ch);
    };
  }, []);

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

  return (
    <main className="flex min-h-dvh flex-col items-center gap-8 px-6 py-8 lg:flex-row lg:items-center lg:justify-center lg:gap-14">
      <div className="flex h-[88dvh] items-center justify-center">
        {recap ? (
          <Reel recap={recap} />
        ) : (
          <div className="flex aspect-[9/16] h-full max-h-[88dvh] flex-col items-center justify-center gap-4 rounded-[2rem] border border-dashed border-white/20 p-8 text-center text-white/60">
            <KaleiLogo className="h-20 w-20" />
            <p className="text-xl">Aún no hay recap. Presiona el botón y la IA lo dirige.</p>
          </div>
        )}
      </div>

      <aside className="flex w-full max-w-md flex-col gap-5">
        <div className="flex items-center gap-3">
          <KaleiLogo className="h-12 w-12" />
          <div>
            <h1 className="text-3xl font-black leading-none">{recap?.title ?? "Kalei Recap"}</h1>
            <p className="text-white/60">La IA no edita video, dirige.</p>
          </div>
        </div>

        <button onClick={generate} disabled={loading}
          className="rounded-2xl bg-white px-6 py-4 text-lg font-bold text-black disabled:opacity-60">
          {loading ? "La IA está dirigiendo tu recap…" : recap ? "Armar un recap nuevo" : "Armar el recap con IA ▶"}
        </button>
        {msg && <p className="text-sm text-amber-300">{msg}</p>}

        {recap && (
          <div className="flex flex-col gap-3 rounded-3xl bg-white/5 p-5">
            <p className="text-sm font-semibold uppercase tracking-wide text-white/50">Post listo para redes</p>
            <p className="whitespace-pre-line text-lg leading-snug">{recap.post}</p>
            <button onClick={copy} className="self-start rounded-xl border border-white/20 px-4 py-2 font-semibold">
              {copied ? "¡Copiado!" : "Copiar post"}
            </button>
          </div>
        )}

        <Link href="/muro" className="text-white/60 underline">← Volver al muro</Link>
      </aside>
    </main>
  );
}
