"use client";

import { useEffect, useState } from "react";
import type { Recap } from "@/lib/types";

const enc = encodeURIComponent;

export function ShareRecap({ recap }: { recap: Recap }) {
  const [origin, setOrigin] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => setOrigin(window.location.origin), []);

  const url = `${origin}/r/${recap.id}`;
  const image = `${origin}/r/${recap.id}/opengraph-image`;
  const text = recap.post;

  function flash(m: string) {
    setMsg(m);
    setTimeout(() => setMsg(""), 1800);
  }

  async function share() {
    setBusy(true);
    try {
      // En el celular: comparte la portada como imagen (sirve para Instagram/WhatsApp) + texto + link.
      try {
        const blob = await (await fetch(image)).blob();
        const file = new File([blob], "kalei-recap.png", { type: "image/png" });
        if (navigator.canShare?.({ files: [file] })) {
          await navigator.share({ files: [file], title: recap.title, text: `${text}\n${url}` });
          return;
        }
      } catch (e) {
        if ((e as Error)?.name === "AbortError") return;
      }
      if (navigator.share) {
        await navigator.share({ title: recap.title, text, url });
        return;
      }
      await navigator.clipboard.writeText(`${text}\n${url}`);
      flash("Post y link copiados ✓");
    } catch (e) {
      if ((e as Error)?.name !== "AbortError") flash("No se pudo compartir");
    } finally {
      setBusy(false);
    }
  }

  async function copyLink() {
    await navigator.clipboard.writeText(url);
    flash("Link copiado ✓");
  }

  const links = [
    { name: "WhatsApp", color: "#25D366", href: `https://wa.me/?text=${enc(`${text}\n${url}`)}` },
    { name: "X", color: "#ffffff", href: `https://x.com/intent/post?text=${enc(recap.title + " — hecho con Kalei Recap")}&url=${enc(url)}` },
    { name: "LinkedIn", color: "#0A66C2", href: `https://www.linkedin.com/sharing/share-offsite/?url=${enc(url)}` },
    { name: "Facebook", color: "#1877F2", href: `https://www.facebook.com/sharer/sharer.php?u=${enc(url)}` },
  ];

  return (
    <div className="flex flex-col gap-3">
      <button onClick={share} disabled={busy || !origin}
        className="rounded-2xl bg-white px-6 py-3.5 text-lg font-black text-black transition active:scale-95 disabled:opacity-60">
        {busy ? "Preparando…" : "Compartir recap ↗"}
      </button>
      <div className="grid grid-cols-4 gap-2">
        {links.map((l) => (
          <a key={l.name} href={l.href} target="_blank" rel="noopener noreferrer"
            className="flex flex-col items-center gap-1 rounded-xl border border-white/15 bg-black/30 px-2 py-2.5 text-xs font-bold transition hover:bg-white/10">
            <span className="h-2.5 w-2.5 rounded-full" style={{ background: l.color }} />
            {l.name}
          </a>
        ))}
      </div>
      <div className="flex gap-2">
        <button onClick={copyLink} className="flex-1 rounded-xl border border-white/15 bg-black/30 px-3 py-2 text-sm font-bold transition hover:bg-white/10">🔗 Copiar link</button>
        <a href={image} download="kalei-recap.png" className="flex-1 rounded-xl border border-white/15 bg-black/30 px-3 py-2 text-center text-sm font-bold transition hover:bg-white/10">⬇ Descargar portada</a>
      </div>
      {msg && <p role="status" className="text-sm font-bold text-[#2EC4B6]">{msg}</p>}
    </div>
  );
}
