import { AppShell } from "@/components/AppShell";
import { SpTrackingBoard } from "@/components/sp/SpTrackingBoard";
import { listPilotDataSafe } from "@/lib/pelota-parada/piloto-store";
import {
  getWyscoutDiscoverySnapshotSafe,
  listWyscoutIndexSafe,
  listWyscoutMatchResourcesSafe,
} from "@/lib/pelota-parada/wyscout-index";

export const dynamic = "force-dynamic";

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const [sp, { events }, wyscoutItems, wyscoutMatchResources] = await Promise.all([
    searchParams,
    listPilotDataSafe(),
    listWyscoutIndexSafe(),
    listWyscoutMatchResourcesSafe(),
  ]);
  const { discoverySummary, candidatesByEventId } = await getWyscoutDiscoverySnapshotSafe(wyscoutItems);
  const e = typeof sp.e === "string" ? sp.e.slice(0, 80) : undefined;
  return (
    <AppShell crumb="Pelota parada" crumbCurrent="Rivales" path="/pelota-parada/rivales" pill="Pelota parada · ataque y defensa">
      <SpTrackingBoard
        mode="rivales"
        initial={e}
        pilotEvents={events}
        wyscoutItems={wyscoutItems}
        wyscoutMatchResources={wyscoutMatchResources}
        wyscoutDiscoverySummary={discoverySummary}
        wyscoutCandidatesByEventId={candidatesByEventId}
      />
    </AppShell>
  );
}
