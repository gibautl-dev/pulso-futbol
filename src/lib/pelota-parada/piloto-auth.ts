import { NextResponse } from "next/server";

export const PILOT_NO_STORE = { "Cache-Control": "private, no-store" };

function safeEqual(a: string, b: string): boolean {
  const len = Math.max(a.length, b.length);
  let diff = a.length ^ b.length;
  for (let i = 0; i < len; i++) diff |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  return diff === 0;
}

export function pilotConfiguredPassword(): string {
  return (process.env.DEMO_PASSWORD ?? process.env.PF_DEMO_PASSWORD ?? "").trim();
}

export function passwordFromAuthHeader(header: string | null): string | null {
  if (!header || !header.toLowerCase().startsWith("basic ")) return null;
  try {
    const decoded = Buffer.from(header.slice(6).trim(), "base64").toString("utf8");
    const idx = decoded.indexOf(":");
    return idx >= 0 ? decoded.slice(idx + 1) : null;
  } catch {
    return null;
  }
}

/**
 * Exige autenticación Basic Auth en el servidor para todos los endpoints del piloto.
 * Nunca permite acceso anónimo: si no hay contraseña configurada devuelve 503;
 * si falta o no coincide la credencial devuelve 401.
 */
export function requirePilotAuth(req: Request): NextResponse | null {
  const password = pilotConfiguredPassword();
  if (!password) {
    return NextResponse.json(
      { error: "Piloto de pelota parada: configuración de acceso privado pendiente." },
      { status: 503, headers: PILOT_NO_STORE },
    );
  }
  const given = passwordFromAuthHeader(req.headers.get("authorization"));
  if (given !== null && safeEqual(given, password)) return null;

  return new NextResponse("Acceso restringido · Pulso Fútbol", {
    status: 401,
    headers: {
      "WWW-Authenticate": 'Basic realm="Pulso Futbol", charset="UTF-8"',
      "Content-Type": "text/plain; charset=utf-8",
      ...PILOT_NO_STORE,
    },
  });
}
