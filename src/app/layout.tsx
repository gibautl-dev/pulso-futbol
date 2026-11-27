import type { Metadata } from "next";
import { DM_Serif_Display, Inter } from "next/font/google";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const dm = DM_Serif_Display({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-dm",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Pulso Fútbol",
  description: "Prototipo ilustrativo · Inteligencia de video, datos y entorno para el cuerpo técnico.",
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es" className={`${inter.variable} ${dm.variable}`}>
      <body className="antialiased">{children}</body>
    </html>
  );
}
