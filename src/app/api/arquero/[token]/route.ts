import { NextResponse } from "next/server";
import { trainingConfigMissing } from "@/lib/training/config";
import { clientIp, loadPublicKeeperData, markViewed, rateLimited, resolveToken } from "@/lib/training/share";

// API PÚBLICA (sin contraseña de la demo): la única llave es el token del link.
// Devuelve solo los clips del arquero dueño del link, con URLs firmadas de ~1 h.
export const dynamic = "force-dynamic";

const HEADERS = {
  "Cache-Control": "private, no-store",
  "X-Robots-Tag": "noindex, nofollow",
  "Referrer-Policy": "no-referrer",
};
const NO_DISPONIBLE = "Este link no está disponible. Pedile uno nuevo a tu cuerpo técnico.";

export async function GET(req: Request, ctx: { params: Promise<{ token: string }> }) {
  const { token } = await ctx.params;
  const ip = clientIp(req);
  if (rateLimited("api:" + ip, 120)) {
    return NextResponse.json({ error: "Demasiados intentos. Probá de nuevo en un minuto." }, { status: 429, headers: { ...HEADERS, "Retry-After": "60" } });
  }
  // La API pública también exige el acceso privado a los videos (si falta, no se sirve nada).
  if (trainingConfigMissing().some((m) => m.startsWith("SUPABASE"))) {
    return NextResponse.json({ error: NO_DISPONIBLE }, { status: 404, headers: HEADERS });
  }
  try {
    const row = await resolveToken(token);
    if (!row) {
      // los tokens inválidos gastan un cupo más estricto, para frenar adivinación
      if (rateLimited("bad:" + ip, 20)) {
        return NextResponse.json({ error: "Demasiados intentos. Probá de nuevo en un minuto." }, { status: 429, headers: { ...HEADERS, "Retry-After": "60" } });
      }
      return NextResponse.json({ error: NO_DISPONIBLE }, { status: 404, headers: HEADERS });
    }
    const data = await loadPublicKeeperData(row);
    if (new URL(req.url).searchParams.get("r") !== "1") await markViewed(row);
    return NextResponse.json(data, { headers: HEADERS });
  } catch (e) {
    console.error("arquero/token", e instanceof Error ? e.message : e);
    return NextResponse.json({ error: "No se pudieron cargar los ejercicios. Probá de nuevo en un rato." }, { status: 502, headers: HEADERS });
  }
}
