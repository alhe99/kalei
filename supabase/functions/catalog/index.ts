import { createClient } from "npm:@supabase/supabase-js@2.120.0";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const CATEGORIES = ["Llegada", "Gente", "Charlas", "Manos al código", "Comida y café", "Momentos"];

const schema = {
  type: "object",
  additionalProperties: false,
  required: ["category", "caption", "score"],
  properties: {
    category: { type: "string", enum: CATEGORIES },
    caption: { type: "string", description: "Descripción viva en español, máximo 12 palabras." },
    score: { type: "integer", description: "Del 1 al 10: qué tan buen momento es para el recap." },
  },
};

async function chat(body: Record<string, unknown>) {
  const r = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: { Authorization: `Bearer ${Deno.env.get("OPENIA_API_KEY")}`, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const j = await r.json();
  if (!r.ok) throw new Error(j.error?.message ?? `OpenAI ${r.status}`);
  return JSON.parse(j.choices[0].message.content);
}

async function classify(url: string, author: string, review: string | null) {
  const messages = [
    {
      role: "system",
      content:
        "Eres el director creativo de Kalei Recap. Catalogas fotos que suben los invitados de un evento (un Builder Day de Supabase en San Salvador: gente construyendo apps con IA). " +
        "Devuelve: la categoría que mejor encaja; una descripción corta y viva en español (máx. 12 palabras, sin 'la imagen muestra', sin inventar nombres); " +
        "y un puntaje del 1 al 10 de qué tan buen momento es para el recap (emoción, gente, acción, nitidez, composición).",
    },
    {
      role: "user",
      content: [
        { type: "text", text: `Subida por ${author}.${review ? ` Su reseña: "${review}"` : ""}` },
        { type: "image_url", image_url: { url, detail: "low" } },
      ],
    },
  ];
  const response_format = { type: "json_schema", json_schema: { name: "catalogo", strict: true, schema } };
  try {
    return await chat({ model: "gpt-5.4-mini", reasoning_effort: "low", messages, response_format });
  } catch (e) {
    console.error("gpt-5.4-mini failed, falling back", e);
    return await chat({ model: "gpt-4.1-mini", messages, response_format });
  }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  const { id } = await req.json().catch(() => ({}));
  if (!id) return Response.json({ error: "id requerido" }, { status: 400, headers: cors });

  const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const { data: photo } = await sb.from("photos").select("*").eq("id", id).single();
  if (!photo) return Response.json({ error: "no existe" }, { status: 404, headers: cors });
  if (photo.status !== "pending") return Response.json({ ok: true, skipped: true }, { headers: cors });

  try {
    const out = await classify(photo.url, photo.author, photo.review);
    const score = Math.max(1, Math.min(10, Math.round(Number(out.score) || 5)));
    const category = CATEGORIES.includes(out.category) ? out.category : "Momentos";
    await sb.from("photos").update({ category, caption: String(out.caption).slice(0, 140), score, status: "done" }).eq("id", id);
    return Response.json({ ok: true, category, caption: out.caption, score }, { headers: cors });
  } catch (e) {
    // Regla de oro: si la IA falla, la foto se queda sin descripción, sin error visible.
    console.error(e);
    await sb.from("photos").update({ status: "failed" }).eq("id", id);
    return Response.json({ ok: false }, { headers: cors });
  }
});
