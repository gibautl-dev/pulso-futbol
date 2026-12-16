import { NextResponse } from "next/server";
import { CURATED_SUGGESTIONS, SUGGESTION_LABEL } from "@/lib/sp/catalog";
import { NO_STORE } from "@/lib/sp/http";

export const dynamic = "force-dynamic";

/**
 * "Sugerir equipos (IA)". Hoy corre en modo reglas: catálogo curado por reputación pública en pelota parada, sin números.
 * Punto de enchufe: si se carga OPENAI_API_KEY (gasto pago, decide Leandro) y un feed de eventos, acá se rankea con datos reales.
 */
export async function GET(req: Request) {
  const leagues = (new URL(req.url).searchParams.get("leagues") ?? "").split(",").filter(Boolean);
  const list = CURATED_SUGGESTIONS.filter((s) => !leagues.length || leagues.includes(s.league));
  return NextResponse.json(
    {
      mode: "reglas",
      label: SUGGESTION_LABEL,
      note: "Modo reglas: catálogo curado por reputación pública en pelota parada, sin estadísticas. Con un feed de eventos (y la IA conectada) se ordenaría por datos reales.",
      suggestions: list,
    },
    { headers: NO_STORE },
  );
}
