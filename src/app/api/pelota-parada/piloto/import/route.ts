import { NextResponse } from "next/server";
import { PILOT_NO_STORE, requirePilotAuth } from "@/lib/pelota-parada/piloto-auth";
import { importPilotFromFile } from "@/lib/pelota-parada/piloto-store";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const denied = requirePilotAuth(req);
  if (denied) return denied;
  try {
    const summary = await importPilotFromFile();
    return NextResponse.json({ ok: true, summary }, { headers: PILOT_NO_STORE });
  } catch (e) {
    console.error("piloto import POST", e instanceof Error ? e.message : e);
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "No se pudo ejecutar la importación." },
      { status: 500, headers: PILOT_NO_STORE },
    );
  }
}
