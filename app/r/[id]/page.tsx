import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getRecap } from "@/lib/recap-server";
import { Reel } from "@/components/reel";
import { ShareRecap } from "@/components/share-recap";
import { KaleiWordmark } from "@/components/kalei-wordmark";
import { KaleiBackdrop } from "@/components/kalei-backdrop";

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const recap = await getRecap(id);
  if (!recap) return { title: "Kalei Recap" };
  const description = `${recap.scenes.photos} fotos de ${recap.scenes.people} personas. La IA armó el recap en vivo.`;
  return {
    title: `${recap.title} · Kalei Recap`,
    description,
    openGraph: { title: recap.title, description, siteName: "Kalei Recap" },
    twitter: { card: "summary_large_image", title: recap.title, description },
  };
}

async function SharedRecap({ params }: Props) {
  const { id } = await params;
  const recap = await getRecap(id);
  if (!recap) notFound();
  return (
    <>
      <div className="flex h-[80dvh] items-center justify-center lg:h-[88dvh]">
        <Reel recap={recap} />
      </div>
      <aside className="flex w-full max-w-md flex-col gap-5">
        <KaleiWordmark className="text-3xl" />
        <h1 className="font-display text-4xl leading-none">{recap.title}</h1>
        <p className="whitespace-pre-line text-lg leading-snug text-white/85">{recap.post}</p>
        <ShareRecap recap={recap} />
        <Link href="/subir" className="rounded-2xl border border-white/20 px-6 py-3 text-center font-bold transition hover:bg-white/10">📸 Sube tu foto al muro</Link>
      </aside>
    </>
  );
}

export default function Page({ params }: Props) {
  return (
    <main className="relative flex min-h-dvh flex-col items-center gap-8 px-6 py-8 lg:flex-row lg:justify-center lg:gap-14">
      <KaleiBackdrop dim={72} />
      <Suspense fallback={<p className="mt-40 text-xl text-white/60">Cargando recap…</p>}>
        <SharedRecap params={params} />
      </Suspense>
    </main>
  );
}
