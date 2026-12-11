<p align="center">
  <img src="app/icon.svg" width="96" alt="Kalei Recap" />
</p>

<h1 align="center">Kalei Recap</h1>

<p align="center"><strong>Tu evento, contado por todos. La IA arma el recap en vivo.</strong></p>

<p align="center">
  <a href="https://kaleicap.vercel.app">kaleicap.vercel.app</a>
</p>

---

Kalei viene de **caleidoscopio**: muchos fragmentos, de muchas personas, forman una sola historia.

Los invitados de un evento escanean un QR, suben sus fotos con su nombre y una reseña corta, y en segundos aparecen en un **muro en vivo** proyectado en pantalla grande. La IA cataloga cada foto mientras llega y, cuando el evento termina, arma un **recap**: un reel vertical 9:16 con las mejores escenas en orden de historia, citas reales de los invitados y un post listo para compartir en redes.

Construido en vivo durante el **Supabase Builder Day** en San Salvador.

## Cómo funciona

```
 Invitado (celular)              Supabase                          Pantalla grande
 ──────────────────              ────────                          ───────────────
 /subir ── foto + reseña ──►  Storage (bucket photos)
                              Database (photos) ── Realtime ──►   /muro  (mosaico en vivo)
                                   │
                                   └─► Edge Function `catalog`
                                        IA: categoría + caption + score
                                                     │
                                        update photos ── Realtime ──► el tile cambia de tamaño/color

 /recap ── "Armar recap" ──►  Edge Function `recap`
                              IA: elige y ordena escenas, escribe título y post
                              Database (recaps) ─────────────────► reel 9:16 + /r/[id] para compartir
```

## Features

- **Subir sin login** (`/subir`): cámara o galería, preview, nombre y reseña de hasta 280 caracteres. La foto va directo a Storage y queda en el muro al instante; la IA la cataloga en segundo plano.
- **Muro en vivo** (`/muro`): mosaico tipo caleidoscopio en WebGL (React Three Fiber + shaders propios, bloom y chromatic aberration). El tamaño de cada tile depende del score de la IA y el color, de la categoría. Las fotos nuevas entran en grande, hay una cinta de reseñas y un QR para que se sume más gente.
- **Multiusuario con Realtime Presence**: el muro muestra cuántas personas están conectadas y quién está subiendo una foto en ese momento.
- **Catalogación con IA** (edge function `catalog`): visión + structured outputs para asignar categoría (Llegada, Gente, Charlas, Manos al código, Comida y café, Momentos), un caption corto en español y un score del 1 al 10.
- **Recap con IA** (edge function `recap`): la IA actúa como director creativo, elige entre 6 y 10 escenas, las ordena como historia (llegada → ambiente → momento fuerte → cierre), les pone texto en pantalla, mete citas reales de las reseñas y escribe el título y el post.
- **Reel vertical 9:16**: barras tipo stories, Ken Burns, texto palabra por palabra, citas y cierre con la marca. Se puede ver en pantalla completa.
- **Compartir** (`/r/[id]`): link permanente por recap con OG image tipo collage, share nativo con imagen, WhatsApp, X, LinkedIn, Facebook y descarga de la portada.
- **Branding**: logo animado (los fragmentos se juntan y el hexágono gira de a 60° como caleidoscopio), wordmark `KaleiWordmark` y Bricolage Grotesque como display font. Todas las animaciones respetan `prefers-reduced-motion`.

## Stack

| Capa | Tecnología |
|---|---|
| Frontend | Next.js 16 (App Router, Cache Components), React 19, Tailwind CSS v3, motion |
| Muro 3D | three.js, React Three Fiber, drei, postprocessing |
| Backend | Supabase: Postgres + RLS, Storage, Realtime (Postgres Changes + Presence), Edge Functions (Deno) |
| IA | OpenAI (visión + structured outputs) desde las edge functions |
| Deploy | Vercel (frontend) + Supabase (database y functions) |

## Estructura

```
app/
  page.tsx                 home
  subir/                   subir foto + reseña
  muro/                    muro en vivo para proyectar
  recap/                   armar y ver el recap
  r/[id]/                  link permanente para compartir (+ opengraph-image)
components/
  kalei-logo.tsx           logo animado
  kalei-wordmark.tsx       wordmark "Kalei Recap"
  muro-gl/                 muro WebGL (escena + shaders)
  reel.tsx                 reel vertical 9:16
  share-recap.tsx          botones de compartir
lib/
  supabase/                clients de browser y server
  use-room.ts              Realtime Presence (conectados / "X está subiendo")
  recap-server.ts          lectura del recap en server
supabase/
  migrations/              tablas photos y recaps, bucket photos, RLS y Realtime
  functions/catalog/       IA: catalogar foto
  functions/recap/         IA: armar recap
```

## Correr local

```bash
npm install
cp .env.example .env.local   # pon la URL y la publishable key de tu proyecto Supabase
npm run dev
```

### Supabase

```bash
supabase link --project-ref <tu-project-ref>
supabase db push                                 # aplica supabase/migrations
supabase secrets set OPENIA_API_KEY=<tu-openai-key>
supabase functions deploy catalog
supabase functions deploy recap
```

## Variables y secrets

Ninguna key vive en el repo.

| Dónde | Nombre | Para qué |
|---|---|---|
| Vercel / `.env.local` | `NEXT_PUBLIC_SUPABASE_URL` | URL del proyecto Supabase |
| Vercel / `.env.local` | `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | publishable key (pública por diseño, protegida por RLS) |
| Supabase secrets | `OPENIA_API_KEY` | key de OpenAI que usan las edge functions |

Las edge functions usan además `SUPABASE_URL` y `SUPABASE_SERVICE_ROLE_KEY`, que Supabase inyecta automáticamente.

## Seguridad

- Sin login: los invitados solo pueden **insertar** fotos y **leer** el muro. RLS valida que la URL sea del bucket `photos` y que el path tenga formato `uuid.ext`, así nadie puede apuntar a imágenes externas.
- El bucket solo acepta imágenes y tiene límite de tamaño.
- Catalogar y armar el recap pasa por edge functions con la service role key del lado del servidor; el cliente nunca la ve.
