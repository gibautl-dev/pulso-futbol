import { AppShell } from "@/components/AppShell";
import { SpHub } from "@/components/sp/SpHub";
import { listPilotDataSafe } from "@/lib/pelota-parada/piloto-store";

export const dynamic = "force-dynamic";

export default async function Page() {
  const { matches, events, series } = await listPilotDataSafe();
  return (
    <AppShell crumb="Pelota parada" crumbCurrent="Inicio" path="/pelota-parada" pill="Pelota parada · ataque y defensa">
      <SpHub pilotMatches={matches} pilotEvents={events} pilotSeries={series} />
    </AppShell>
  );
}
