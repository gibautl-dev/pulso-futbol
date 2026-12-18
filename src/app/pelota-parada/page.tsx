import { AppShell } from "@/components/AppShell";
import { SpHub } from "@/components/sp/SpHub";
import { listPilotDataSafe } from "@/lib/pelota-parada/piloto-store";
import { listWyscoutIndexSafe } from "@/lib/pelota-parada/wyscout-index";

export const dynamic = "force-dynamic";

export default async function Page() {
  const [{ matches, events, series }, wyscoutItems] = await Promise.all([
    listPilotDataSafe(),
    listWyscoutIndexSafe(),
  ]);
  const wyscoutCounts: Record<string, number> = {};
  for (const it of wyscoutItems) {
    wyscoutCounts[it.seleccion_referencia] = (wyscoutCounts[it.seleccion_referencia] ?? 0) + 1;
  }
  return (
    <AppShell crumb="Pelota parada" crumbCurrent="Inicio" path="/pelota-parada" pill="Pelota parada · ataque y defensa">
      <SpHub
        pilotMatches={matches}
        pilotEvents={events}
        pilotSeries={series}
        wyscoutTotal={wyscoutItems.length}
        wyscoutCounts={wyscoutCounts}
      />
    </AppShell>
  );
}
