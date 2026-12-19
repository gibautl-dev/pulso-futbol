import { NextResponse } from "next/server";
import { PILOT_NO_STORE, requirePilotAuth } from "@/lib/pelota-parada/piloto-auth";
import { getWyscoutDiscoverySnapshotSafe, listWyscoutIndexSafe } from "@/lib/pelota-parada/wyscout-index";
import { runWyscoutVideoDiscovery } from "@/lib/pelota-parada/wyscout-video-discovery";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const denied = requirePilotAuth(req);
  if (denied) return denied;
  let trigger: "manual" | "scheduled" | "initial" = "manual";
  try {
    const body = (await req.json()) as { trigger?: unknown };
    if (body?.trigger === "scheduled" || body?.trigger === "initial" || body?.trigger === "manual") {
      trigger = body.trigger;
    }
  } catch {
    // body vacío permitido
  }

  try {
    const { run, perMatchSummary } = await runWyscoutVideoDiscovery(trigger);
    const items = await listWyscoutIndexSafe();
    const { discoverySummary, candidatesByEventId } = await getWyscoutDiscoverySnapshotSafe(items);
    return NextResponse.json(
      { ok: true, run, perMatchSummary, discoverySummary, candidatesByEventId, items },
      { headers: PILOT_NO_STORE },
    );
  } catch (e) {
    const message = e instanceof Error ? e.message : "Error ejecutando la búsqueda de videos.";
    return NextResponse.json({ ok: false, error: message }, { status: 500, headers: PILOT_NO_STORE });
  }
}
