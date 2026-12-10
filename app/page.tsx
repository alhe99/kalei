import Link from "next/link";
import { KaleiLogo } from "@/components/kalei-logo";

export default function Home() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-xl flex-col items-center justify-center gap-8 px-6 text-center">
      <KaleiLogo className="h-28 w-28" />
      <div>
        <h1 className="text-5xl font-black tracking-tight">Kalei Recap</h1>
        <p className="mt-3 text-lg text-white/70">Tu evento, contado por todos. La IA arma el recap en vivo.</p>
      </div>
      <div className="flex w-full flex-col gap-3">
        <Link href="/subir" className="rounded-2xl bg-white px-6 py-4 text-lg font-bold text-black">Subir mi foto</Link>
        <Link href="/muro" className="rounded-2xl border border-white/20 px-6 py-4 text-lg font-semibold">Ver el muro en vivo</Link>
        <Link href="/recap" className="rounded-2xl border border-white/20 px-6 py-4 text-lg font-semibold">Ver el recap</Link>
      </div>
      <p className="text-sm text-white/40">Kalei viene de caleidoscopio: muchos fragmentos, de muchas personas, forman una sola historia.</p>
    </main>
  );
}
