import Link from "next/link";
import { KaleiLogo } from "@/components/kalei-logo";
import { KaleiWordmark } from "@/components/kalei-wordmark";

export default function Home() {
  return (
    <main className="relative isolate flex min-h-dvh flex-col items-center justify-center overflow-hidden px-6 py-12 text-center">
      {/* caleidoscopio gigante de fondo, girando lento */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 flex items-center justify-center">
        <KaleiLogo animated={false} className="spin-slow h-[150vmax] w-[150vmax] opacity-[0.06] blur-[2px]" />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_0%,#0b0b12_70%)]" />
      </div>

      <div className="flex w-full max-w-xl flex-col items-center gap-9">
        <KaleiLogo className="h-32 w-32 drop-shadow-[0_0_40px_rgba(131,56,236,0.45)] sm:h-40 sm:w-40" />
        <div>
          <KaleiWordmark as="h1" withLogo={false} className="text-6xl sm:text-8xl" />
          <p className="mx-auto mt-5 max-w-md text-balance text-lg text-white/75 sm:text-xl">
            Tu evento, contado por todos. La IA arma el recap en vivo.
          </p>
        </div>

        <div className="flex w-full flex-col gap-3">
          <Link
            href="/subir"
            className="group relative overflow-hidden rounded-2xl bg-white px-6 py-4 text-lg font-bold text-black transition-transform hover:scale-[1.02] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#3A86FF] active:scale-[0.98]"
          >
            Subir mi foto
            <span aria-hidden="true" className="absolute inset-x-0 bottom-0 h-1 bg-[linear-gradient(90deg,#FF3D7F,#FF9F1C,#FFD23F,#2EC4B6,#3A86FF,#8338EC)]" />
          </Link>
          <Link
            href="/muro"
            className="rounded-2xl border border-white/20 px-6 py-4 text-lg font-semibold transition-colors hover:border-white/50 hover:bg-white/5 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#3A86FF]"
          >
            Ver el muro en vivo
          </Link>
          <Link
            href="/recap"
            className="rounded-2xl border border-white/20 px-6 py-4 text-lg font-semibold transition-colors hover:border-white/50 hover:bg-white/5 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#3A86FF]"
          >
            Ver el recap
          </Link>
        </div>

        <p className="max-w-sm text-balance text-sm text-white/45">
          Kalei viene de caleidoscopio: muchos fragmentos, de muchas personas, forman una sola historia.
        </p>
      </div>
    </main>
  );
}
