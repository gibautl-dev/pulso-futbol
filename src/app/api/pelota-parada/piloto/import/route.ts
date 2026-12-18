import { NextResponse } from "next/server";
import { PILOT_NO_STORE, requirePilotAuth } from "@/lib/pelota-parada/piloto-auth";
import { importPilotFromFile, importPilotRows } from "@/lib/pelota-parada/piloto-store";

export const dynamic = "force-dynamic";

/**
 * Importación idempotente. Si el body trae el array de eventos.json se usa ese;
 * si no, se lee eventos.json de la carpeta fuente local (solo en la máquina de desarrollo).
 */
export async function POST(req: Request) {
  const denied = requirePilotAuth(req);
  if (denied) return denied;
  try {
    const text = await req.text();
    let summary;
    if (text.trim()) {
      let parsed: unknown;
      try {
        parsed = JSON.parse(text);
      } catch {
        return NextResponse.json({ error: "JSON inválido." }, { status: 400, headers: PILOT_NO_STORE });
      }
      const rows = Array.isArray(parsed) ? parsed : (parsed as { events?: unknown })?.events;
      summary = await importPilotRows(rows);
    } else {
      summary = await importPilotFromFile();
    }
    return NextResponse.json({ ok: true, summary }, { headers: PILOT_NO_STORE });
  } catch (e) {
    console.error("piloto import POST", e instanceof Error ? e.message : e);
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "No se pudo ejecutar la importación." },
      { status: 500, headers: PILOT_NO_STORE },
    );
  }
}
