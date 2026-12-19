import { NextResponse } from "next/server";
import { PILOT_NO_STORE, requirePilotAuth } from "@/lib/pelota-parada/piloto-auth";
import {
  getWyscoutDiscoverySnapshotSafe,
  listWyscoutIndexSafe,
  listWyscoutMatchMetadataSafe,
  listWyscoutMatchResourcesSafe,
} from "@/lib/pelota-parada/wyscout-index";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const denied = requirePilotAuth(req);
  if (denied) return denied;
  const [items, matchResources, matchMetadata] = await Promise.all([
    listWyscoutIndexSafe(),
    listWyscoutMatchResourcesSafe(),
    listWyscoutMatchMetadataSafe(),
  ]);
  const { discoverySummary, candidatesByEventId } = await getWyscoutDiscoverySnapshotSafe(items);
  const counts: Record<string, number> = {};
  for (const it of items) {
    counts[it.seleccion_referencia] = (counts[it.seleccion_referencia] ?? 0) + 1;
  }
  return NextResponse.json(
    { total: items.length, counts, items, matchResources, matchMetadata, discoverySummary, candidatesByEventId },
    { headers: PILOT_NO_STORE },
  );
}
