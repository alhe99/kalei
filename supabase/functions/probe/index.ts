Deno.serve(async () => {
  const r = await fetch("https://api.openai.com/v1/models", { headers: { Authorization: "Bearer " + Deno.env.get("OPENIA_API_KEY") } });
  const j = await r.json();
  const ids = (j.data ?? []).map((m: { id: string }) => m.id).filter((id: string) => /^gpt-(4\.1|5|4o)/.test(id)).sort();
  return Response.json({ status: r.status, ids, error: j.error?.message });
});
