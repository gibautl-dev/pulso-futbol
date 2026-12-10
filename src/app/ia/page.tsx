import { Suspense } from "react";
import { AppShell } from "@/components/AppShell";
import { IaBoard } from "@/components/IaBoard";

export default function IaPage() {
  return (
    <AppShell crumb="Preguntale a Pulso Fútbol" crumbCurrent="Preguntale a Pulso Fútbol" path="/ia" variant="rail">
      <Suspense fallback={<p className="text-sm text-[#8A8A98]">Cargando asistente…</p>}>
        <IaBoard />
      </Suspense>
    </AppShell>
  );
}
