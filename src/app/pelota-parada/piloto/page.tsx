import { AppShell } from "@/components/AppShell";
import { SpPilotBoard } from "@/components/sp/SpPilotBoard";
import type { ClipPhaseKey } from "@/lib/pelota-parada/piloto-domain";
import { listPilotDataSafe } from "@/lib/pelota-parada/piloto-store";

export const dynamic = "force-dynamic";

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [sp, { matches, events, series, backend }] = await Promise.all([searchParams, listPilotDataSafe()]);
  const play = typeof sp.play === "string" ? sp.play.slice(0, 32) : undefined;
  const phaseRaw = typeof sp.phase === "string" ? sp.phase : "exec";
  const phase: ClipPhaseKey = phaseRaw === "prep" || phaseRaw === "resol" ? phaseRaw : "exec";
  const ref = typeof sp.ref === "string" ? sp.ref.slice(0, 60) : "";
  const seriesId = typeof sp.series === "string" ? sp.series.slice(0, 80) : "";

  return (
    <AppShell
      crumb="Pelota parada"
      crumbCurrent="Piloto de video"
      path="/pelota-parada/piloto"
      pill={`Piloto privado · ${events.length} jugadas`}
    >
      <SpPilotBoard
        initialMatches={matches}
        initialEvents={events}
        initialSeriesRows={series}
        backend={backend}
        initialPlay={play}
        initialPhase={phase}
        initialRef={ref}
        initialSeries={seriesId}
      />
    </AppShell>
  );
}
