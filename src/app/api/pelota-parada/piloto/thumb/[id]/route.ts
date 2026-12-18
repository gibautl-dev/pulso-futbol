import { promises as fs } from "node:fs";
import { PILOT_NO_STORE, requirePilotAuth } from "@/lib/pelota-parada/piloto-auth";
import {
  getPilotEventByCode,
  pilotBackendMode,
  resolveThumbAbsolutePath,
  streamPilotThumbFromSupabase,
} from "@/lib/pelota-parada/piloto-store";

export const dynamic = "force-dynamic";

const THUMB_CACHE = {
  "Cache-Control": "private, max-age=300",
  "X-Content-Type-Options": "nosniff",
};

export async function GET(
  req: Request,
  context: { params: Promise<{ id: string }> },
) {
  const denied = requirePilotAuth(req);
  if (denied) return denied;

  const { id } = await context.params;

  if ((await pilotBackendMode()) === "supabase") {
    try {
      const res = await streamPilotThumbFromSupabase(id);
      if (!res.ok) return new Response("Miniatura no disponible", { status: res.status, headers: PILOT_NO_STORE });
      return new Response(res.body, {
        status: 200,
        headers: { "Content-Type": "image/jpeg", ...THUMB_CACHE },
      });
    } catch (e) {
      console.error("piloto thumb GET (supabase)", e instanceof Error ? e.message : e);
      return new Response("Error leyendo miniatura", { status: 500, headers: PILOT_NO_STORE });
    }
  }

  const event = await getPilotEventByCode(id);
  if (!event) {
    return new Response("Miniatura no encontrada", { status: 404, headers: PILOT_NO_STORE });
  }

  const fullPath = await resolveThumbAbsolutePath(event.event_code, event.clip_path);
  if (!fullPath) {
    return new Response("Miniatura no disponible", { status: 404, headers: PILOT_NO_STORE });
  }

  try {
    const data = await fs.readFile(fullPath);
    return new Response(new Uint8Array(data), {
      status: 200,
      headers: {
        "Content-Type": "image/jpeg",
        "Content-Length": String(data.length),
        ...THUMB_CACHE,
      },
    });
  } catch (e) {
    console.error("piloto thumb GET", e instanceof Error ? e.message : e);
    return new Response("Error leyendo miniatura", { status: 500, headers: PILOT_NO_STORE });
  }
}
