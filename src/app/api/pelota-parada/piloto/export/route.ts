import { NextResponse } from "next/server";
import { PILOT_NO_STORE, requirePilotAuth } from "@/lib/pelota-parada/piloto-auth";
import { listPilotData } from "@/lib/pelota-parada/piloto-store";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const denied = requirePilotAuth(req);
  if (denied) return denied;
  try {
    const { matches, events, backend } = await listPilotData();
    const payload = {
      exported_at: new Date().toISOString(),
      source: "pulso-futbol-piloto-pelota-parada",
      backend,
      disclaimer:
        "Muestra revisada visualmente, pendiente de validación técnica del cuerpo técnico. No representa todos los eventos del partido ni detección automática. No calcular frecuencias del partido con estos datos. Los tiempos son relativos al archivo de cada período.",
      matches_count: matches.length,
      events_count: events.length,
      matches,
      events: events.map((e) => ({
        id: e.event_code,
        partido: e.partido,
        equipo_foco: e.equipo_foco,
        archivo: e.archivo_origen,
        periodo: e.periodo,
        equipo_ejecutante: e.equipo_ejecutante,
        fase: e.fase,
        tipo: e.tipo,
        inicio_s: e.inicio_s,
        referencia_s: e.referencia_s,
        fin_s: e.fin_s,
        referencia_clip_s: e.referencia_clip_s,
        salto_clip_s: e.salto_clip_s,
        titulo: e.titulo,
        clave: e.clave,
        clip: e.clip_path,
        estado: e.estado,
        notas: e.notas,
        revisado_at: e.revisado_at,
      })),
    };

    return new NextResponse(JSON.stringify(payload, null, 2) + "\n", {
      status: 200,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": 'attachment; filename="pulso-pelota-parada-revision.json"',
        ...PILOT_NO_STORE,
      },
    });
  } catch (e) {
    console.error("piloto export GET", e instanceof Error ? e.message : e);
    return NextResponse.json({ error: "No se pudo exportar la revisión." }, { status: 500, headers: PILOT_NO_STORE });
  }
}
