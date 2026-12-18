import { NextResponse, type NextRequest } from "next/server";
import { TRAINING_PENDING_MESSAGE, trainingConfigMissing } from "@/lib/training/config";

function safeEqual(a: string, b: string): boolean {
  const len = Math.max(a.length, b.length);
  let diff = a.length ^ b.length;
  for (let i = 0; i < len; i++) diff |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  return diff === 0;
}

function passwordFromHeader(header: string | null): string | null {
  if (!header || !header.toLowerCase().startsWith("basic ")) return null;
  try {
    const decoded = atob(header.slice(6).trim());
    const idx = decoded.indexOf(":");
    return idx >= 0 ? decoded.slice(idx + 1) : null;
  } catch {
    return null;
  }
}

// Única excepción pública: el link de un arquero y su API. La llave es el token del link (hash en la base,
// con vencimiento y revocación); el resto de la app sigue detrás de la contraseña de la demo.
const PUBLIC_SHARE = /^\/(api\/)?arquero\/[A-Za-z0-9_-]{1,64}\/?$/;

export function proxy(req: NextRequest) {
  const p = req.nextUrl.pathname;
  if (PUBLIC_SHARE.test(p)) return NextResponse.next();
  const isTraining = p === "/entrenamiento" || p.startsWith("/entrenamiento/") || p.startsWith("/api/entrenamiento");
  const isPilot = p === "/pelota-parada/piloto" || p.startsWith("/pelota-parada/piloto/") || p.startsWith("/api/pelota-parada/piloto") || p.startsWith("/api/pelota-parada/wyscout-index");

  // Entrenamiento nunca se sirve sin contraseña y acceso privado configurados.
  if (isTraining && trainingConfigMissing().length) {
    return new NextResponse(TRAINING_PENDING_MESSAGE, {
      status: 503,
      headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" },
    });
  }

  const demoPassword = (process.env.DEMO_PASSWORD ?? "").trim();
  const pilotPassword = (process.env.DEMO_PASSWORD ?? process.env.PF_DEMO_PASSWORD ?? "").trim();

  // El piloto de Pelota Parada tampoco se sirve nunca sin contraseña configurada.
  if (isPilot && !pilotPassword) {
    return new NextResponse("Piloto de pelota parada: acceso privado no configurado.", {
      status: 503,
      headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" },
    });
  }

  const password = isPilot ? pilotPassword : demoPassword;
  if (!password) return NextResponse.next();

  const given = passwordFromHeader(req.headers.get("authorization"));
  if (given !== null && safeEqual(given, password)) return NextResponse.next();

  return new NextResponse("Acceso restringido · Pulso Fútbol", {
    status: 401,
    headers: {
      "WWW-Authenticate": 'Basic realm="Pulso Futbol", charset="UTF-8"',
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|api/health).*)"],
};
