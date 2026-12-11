// Fondo plano: el color lo ponen las fotos y el logo, no un blob de gradiente.
export function KaleiBackdrop({ dim = 70 }: { dim?: number }) {
  void dim;
  return <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 bg-[#0b0b12]" />;
}
