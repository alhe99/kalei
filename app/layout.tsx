import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, Geist } from "next/font/google";
import "./globals.css";

const defaultUrl = process.env.VERCEL_PROJECT_PRODUCTION_URL
  ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
  : "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(defaultUrl),
  title: "Kalei Recap",
  description: "Tu evento, contado por todos. La IA arma el recap en vivo.",
  openGraph: {
    title: "Kalei Recap",
    description: "Tu evento, contado por todos. La IA arma el recap en vivo.",
    siteName: "Kalei Recap",
  },
};

export const viewport: Viewport = { themeColor: "#0b0b12" };

const geistSans = Geist({ variable: "--font-geist-sans", display: "swap", subsets: ["latin"] });
const display = Bricolage_Grotesque({ variable: "--font-display", display: "swap", subsets: ["latin"], axes: ["opsz", "wdth"] });

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="es" className={`dark ${geistSans.variable} ${display.variable}`}>
      <body className={`${geistSans.className} min-h-dvh bg-[#0b0b12] text-white antialiased`}>{children}</body>
    </html>
  );
}
