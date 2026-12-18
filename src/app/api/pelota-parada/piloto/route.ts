import { NextResponse } from "next/server";
import { PILOT_NO_STORE, requirePilotAuth } from "@/lib/pelota-parada/piloto-auth";
import {
  listPilotData,
  PILOT_STATUSES,
  updatePilotReview,
  type PilotStatus,
} from "@/lib/pelota-parada/piloto-store";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const denied = requirePilotAuth(req);
  if (denied) return denied;
  try {
    const data = await listPilotData();
    return NextResponse.json(data, { headers: PILOT_NO_STORE });
  } catch (e) {
    console.error("piloto GET", e instanceof Error ? e.message : e);
    return NextResponse.json({ error: "No se pudieron cargar las jugadas del piloto." }, { status: 500, headers: PILOT_NO_STORE });
  }
}

export async function PATCH(req: Request) {
  const denied = requirePilotAuth(req);
  if (denied) return denied;
  let body: { event_code?: unknown; estado?: unknown; notas?: unknown };
  try {
    body = (await req.json()) as { event_code?: unknown; estado?: unknown; notas?: unknown };
  } catch {
    return NextResponse.json({ error: "JSON inválido." }, { status: 400, headers: PILOT_NO_STORE });
  }

  const event_code = typeof body.event_code === "string" ? body.event_code.trim() : "";
  const estado = typeof body.estado === "string" ? (body.estado.trim() as PilotStatus) : "";
  const notas = typeof body.notas === "string" ? body.notas : "";

  if (!/^[A-Za-z0-9_-]{1,32}$/.test(event_code)) {
    return NextResponse.json({ error: "Código de jugada inválido." }, { status: 400, headers: PILOT_NO_STORE });
  }
  if (!PILOT_STATUSES.includes(estado as PilotStatus)) {
    return NextResponse.json({ error: "Estado de revisión inválido." }, { status: 400, headers: PILOT_NO_STORE });
  }

  try {
    const updated = await updatePilotReview({ event_code, estado: estado as PilotStatus, notas });
    if (!updated) {
      return NextResponse.json({ error: "Jugada no encontrada." }, { status: 404, headers: PILOT_NO_STORE });
    }
    return NextResponse.json({ event: updated }, { headers: PILOT_NO_STORE });
  } catch (e) {
    console.error("piloto PATCH", e instanceof Error ? e.message : e);
    return NextResponse.json({ error: "No se pudo guardar la revisión." }, { status: 500, headers: PILOT_NO_STORE });
  }
}
