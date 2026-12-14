import type { Metadata } from "next";
import { SharedKeeperView } from "@/components/training/SharedKeeperView";

// Página PÚBLICA por link (sin contraseña de la demo). Fuera de buscadores; sin enlaces al resto de la app.
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Tus ejercicios · Pulso Fútbol",
  description: "Ejercicios de entrenamiento.",
  robots: { index: false, follow: false, nocache: true, noarchive: true },
  referrer: "no-referrer",
};

export default async function ArqueroPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  return <SharedKeeperView token={token} />;
}
