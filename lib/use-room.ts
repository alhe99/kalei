"use client";

import { useEffect, useRef, useState } from "react";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/client";

// Multiusuario con Realtime Presence: quién está conectado y quién está subiendo fotos ahora.
export type Presence = { role: "guest" | "wall"; name?: string; status?: "idle" | "uploading"; count?: number };
export type Guest = { name: string; uploading: boolean; count: number; color: string };

const COLORS = ["#FF3D7F", "#FF9F1C", "#FFD23F", "#2EC4B6", "#3A86FF", "#8338EC"];
export function colorFor(name: string) {
  let h = 0;
  for (const c of name.toLowerCase()) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return COLORS[h % COLORS.length];
}

export function useRoom(me: Presence) {
  const [guests, setGuests] = useState<Guest[]>([]);
  const channel = useRef<RealtimeChannel | null>(null);
  const latest = useRef(me);
  const meKey = JSON.stringify(me);

  useEffect(() => {
    const sb = createClient();
    const c = sb.channel("kalei-room", { config: { presence: { key: crypto.randomUUID() } } });
    c.on("presence", { event: "sync" }, () => {
      const byName = new Map<string, Guest>();
      for (const metas of Object.values(c.presenceState<Presence>())) {
        const m = metas[metas.length - 1];
        const name = m?.name?.trim();
        if (m?.role !== "guest" || !name) continue;
        const k = name.toLowerCase();
        const prev = byName.get(k);
        const uploading = m.status === "uploading";
        byName.set(k, {
          name,
          uploading: (prev?.uploading ?? false) || uploading,
          count: (prev?.count ?? 0) + (uploading ? m.count ?? 0 : 0),
          color: colorFor(name),
        });
      }
      setGuests([...byName.values()]);
    }).subscribe((status) => {
      if (status === "SUBSCRIBED") {
        channel.current = c;
        c.track(latest.current);
      }
    });
    return () => {
      channel.current = null;
      sb.removeChannel(c);
    };
  }, []);

  useEffect(() => {
    latest.current = me;
    const t = setTimeout(() => channel.current?.track(latest.current), 400);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [meKey]);

  return guests;
}
