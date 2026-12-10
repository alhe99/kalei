import { createClient } from "npm:@supabase/supabase-js@2.120.0";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

type Photo = { id: string; created_at: string; author: string; review: string | null; url: string; category: string | null; caption: string | null; score: number | null };

const schema = {
  type: "object",
  additionalProperties: false,
  required: ["title", "post", "scenes"],
  properties: {
    title: { type: "string", description: "Título del recap, máximo 6 palabras." },
    post: { type: "string", description: "Post para LinkedIn/Instagram en español, 3-5 líneas, con 2-4 hashtags al final." },
    scenes: {
      type: "array",
      description: "Entre 6 y 10 escenas en orden de historia: llegada, ambiente, momento fuerte, cierre.",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["photo_id", "text", "quote", "quote_author"],
        properties: {
          photo_id: { type: "string" },
          text: { type: "string", description: "Texto en pantalla, máximo 7 palabras, con punch." },
          quote: { type: "string", description: "Cita textual de una reseña real que encaje con la escena, o vacío." },
          quote_author: { type: "string", description: "Nombre de quien escribió la cita, o vacío." },
        },
      },
    },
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

async function direct(photos: Photo[]) {
  const lines = photos.map((p) =>
    [p.id, p.created_at.slice(11, 16), p.category ?? "-", `score ${p.score ?? "-"}`, p.caption ?? "-", `${p.author}: ${p.review ?? ""}`].join(" | "),
  );
  const messages = [
    {
      role: "system",
      content:
        "Eres el director de Kalei Recap. Con el catálogo de fotos que subieron los invitados de un evento (Builder Day de Supabase en San Salvador), armas el guion de un reel vertical. " +
        "Elige entre 6 y 10 fotos distintas y ordénalas como historia: llegada, ambiente, momento fuerte y cierre. Prefiere puntajes altos y variedad de personas. " +
        "Usa solo photo_id del catálogo. Las citas deben ser textuales de las reseñas (no inventes); si no hay una que encaje, deja quote y quote_author vacíos. Todo en español, con energía.",
    },
    { role: "user", content: `Catálogo (id | hora | categoría | score | descripción | autor: reseña):\n${lines.join("\n")}` },
  ];
  const response_format = { type: "json_schema", json_schema: { name: "guion_recap", strict: true, schema } };
  try {
    return await chat({ model: "gpt-5.4", reasoning_effort: "low", messages, response_format });
  } catch (e) {
    console.error("gpt-5.4 failed, falling back", e);
    return await chat({ model: "gpt-4.1", messages, response_format });
  }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const { data } = await sb.from("photos").select("id,created_at,author,review,url,category,caption,score").order("created_at").limit(300);
  const all = (data ?? []) as Photo[];
  if (all.length < 3) return Response.json({ error: "Faltan fotos: sube al menos 3." }, { status: 400, headers: cors });

  const byId = new Map(all.map((p) => [p.id, p]));
  const catalogued = all.filter((p) => p.caption);
  const pool = (catalogued.length >= 6 ? catalogued : all).slice(-120);
  const people = new Set(all.map((p) => p.author.trim().toLowerCase())).size;

  let title = "Así se vivió el Builder Day";
  let post = `${all.length} fotos, ${people} personas y una sola historia. #SupabaseBuilderDay #KaleiRecap`;
  let scenes: { photo_id: string; url: string; text: string; quote: string; quote_author: string }[] = [];
  try {
    const out = await direct(pool);
    const seen = new Set<string>();
    for (const s of out.scenes ?? []) {
      const p = byId.get(s.photo_id);
      if (!p || seen.has(p.id)) continue;
      seen.add(p.id);
      scenes.push({ photo_id: p.id, url: p.url, text: s.text, quote: s.quote ?? "", quote_author: s.quote ? s.quote_author ?? p.author : "" });
    }
    if (out.title) title = out.title;
    if (out.post) post = out.post;
  } catch (e) {
    console.error(e);
  }
  if (scenes.length < 3) {
    // Plan B: las fotos con mejor puntaje, en orden cronológico.
    scenes = [...pool]
      .sort((a, b) => (b.score ?? 0) - (a.score ?? 0))
      .slice(0, 8)
      .sort((a, b) => a.created_at.localeCompare(b.created_at))
      .map((p) => ({ photo_id: p.id, url: p.url, text: p.caption ?? p.author, quote: p.review ?? "", quote_author: p.review ? p.author : "" }));
  }

  const { data: recap, error } = await sb
    .from("recaps")
    .insert({ title, post, scenes: { scenes, photos: all.length, people } })
    .select()
    .single();
  if (error) return Response.json({ error: error.message }, { status: 500, headers: cors });
  return Response.json(recap, { headers: cors });
});
