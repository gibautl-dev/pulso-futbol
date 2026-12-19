import { NextResponse } from "next/server";
import { PILOT_NO_STORE, requirePilotAuth } from "@/lib/pelota-parada/piloto-auth";
import { getWyscoutDiscoverySnapshotSafe, listWyscoutIndexSafe } from "@/lib/pelota-parada/wyscout-index";
import { reviewWyscoutVideoCandidate } from "@/lib/pelota-parada/wyscout-video-discovery";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const denied = requirePilotAuth(req);
  if (denied) return denied;

  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ ok: false, error: "JSON inválido." }, { status: 400, headers: PILOT_NO_STORE });
  }

  const action = body.action === "confirm" || body.action === "reject" ? body.action : null;
  const eventId = typeof body.eventId === "string" ? body.eventId.trim() : "";
  if (!action || !eventId) {
    return NextResponse.json(
      { ok: false, error: "Parámetros requeridos: action ('confirm' | 'reject') y eventId." },
      { status: 400, headers: PILOT_NO_STORE },
    );
  }

  try {
    const result = await reviewWyscoutVideoCandidate({
      action,
      eventId,
      candidateId: typeof body.candidateId === "string" ? body.candidateId.trim() : undefined,
      url: typeof body.url === "string" ? body.url.trim() : undefined,
      label: typeof body.label === "string" ? body.label.trim() : undefined,
      timestampSeconds:
        typeof body.timestampSeconds === "number" || typeof body.timestampSeconds === "string"
          ? body.timestampSeconds
          : null,
    });
    const items = await listWyscoutIndexSafe();
    const { discoverySummary, candidatesByEventId } = await getWyscoutDiscoverySnapshotSafe(items);
    return NextResponse.json(
      { ...result, discoverySummary, candidatesByEventId, items },
      { headers: PILOT_NO_STORE },
    );
  } catch (e) {
    const message = e instanceof Error ? e.message : "No se pudo actualizar el candidato.";
    return NextResponse.json({ ok: false, error: message }, { status: 400, headers: PILOT_NO_STORE });
  }
}
