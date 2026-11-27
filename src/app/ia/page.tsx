import { AppShell } from "@/components/AppShell";
import { IaBoard } from "@/components/IaBoard";

export default function IaPage() {
  return (
    <AppShell crumb="Asistente IA" crumbCurrent="Preguntale a Pulso Fútbol" path="/ia" variant="rail">
      <IaBoard />
    </AppShell>
  );
}
