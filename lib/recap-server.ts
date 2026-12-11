import { cacheLife } from "next/cache";
import type { Recap } from "@/lib/types";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Un recap no cambia después de creado: se cachea por id.
export async function getRecap(id: string): Promise<Recap | null> {
  "use cache";
  cacheLife("max");
  if (!UUID.test(id)) return null;
  const r = await fetch(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/rest/v1/recaps?id=eq.${id}&select=*`, {
    headers: { apikey: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY! },
  });
  if (!r.ok) return null;
  const rows = (await r.json()) as Recap[];
  return rows[0] ?? null;
}
