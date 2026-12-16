import { AppShell } from "@/components/AppShell";
import { SpHub } from "@/components/sp/SpHub";

export default function Page() {
  return (
    <AppShell crumb="Pelota parada" crumbCurrent="Inicio" path="/pelota-parada" pill="Pelota parada · ataque y defensa">
      <SpHub />
    </AppShell>
  );
}
