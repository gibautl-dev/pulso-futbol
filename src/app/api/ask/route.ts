import { NextResponse } from "next/server";
import { actionLabelFor } from "@/lib/catalog";
import { matchById, playerById } from "@/lib/fixture";
import { askDeterministic, buildDraft, searchEvents } from "@/lib/query";
import { guideToText, matchDemoGuide } from "@/lib/demo-guide";

export const runtime = "nodejs";

type Body = { query?: string };

export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as Body;
  const query = (body.query ?? "").trim();
  if (!query) {
    return NextResponse.json({ error: "Falta la consulta." }, { status: 400 });
  }

  // Guías de demo: siempre determinísticas, sin pasar por el modelo (rigor fijo aunque haya o no clave).
  const guide = matchDemoGuide(query);
  if (guide) {
    return NextResponse.json({
      query,
      clips: [],
      draft: guideToText(guide),
      highlights: [],
      source: "deterministic",
      notice: "Guía de la demo · respuesta fija sobre contenido público de Pulso Fútbol · el criterio final es del cuerpo técnico.",
      guide,
    });
  }

  const base = askDeterministic(query);
  const key = process.env.OPENAI_API_KEY;
  if (!key) {
    return NextResponse.json(base);
  }

  try {
    const model = process.env.LLM_MODEL || "gpt-4o-mini";
    const baseUrl = (process.env.LLM_BASE_URL || "https://api.openai.com/v1").replace(/\/$/, "");
    const evidence = base.clips.slice(0, 20).map((c) => ({
      id: c.id,
      title: c.title,
      detail: c.detail,
      player: playerById(c.playerId)?.displayName,
      match: matchById(c.matchId)?.label,
      clock: c.matchClock,
      action: actionLabelFor(c),
      tags: c.tags,
    }));
    const res = await fetch(`${baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model,
        temperature: 0.2,
        max_tokens: 180,
        messages: [
          {
            role: "system",
            content:
              [
                "Sos el asistente de Pulso Fútbol para el Departamento de Arqueros/as. Respondé en español rioplatense: corto, conciso y claro: máximo 3 oraciones y 60 palabras, texto corrido, sin listas, viñetas ni introducciones.",
                "Usá el vocabulario del E.A. (entrenador/a de arqueros): duelo (1 vs 1), salida del arco, centros (aéreos / atrás / por adelante), remates (corta / media / larga distancia), desvío, despeje, juego con los pies (pase corto / medio / largo, con o sin presión), saques, ABP ofensivo / defensivo, ubicación en estrategia, defensa del espacio.",
                "Trabajá SOLO con las jugadas provistas: no inventes clips, nombres reales ni métricas. Sugerí, no ordenes: el criterio final es del cuerpo técnico.",
              ].join(" "),
          },
          {
            role: "user",
            content: `Consulta: ${query}\n\nJugadas encontradas:\n${JSON.stringify(evidence, null, 2)}`,
          },
        ],
      }),
    });
    if (!res.ok) {
      return NextResponse.json(base);
    }
    const data = (await res.json()) as { choices?: { message?: { content?: string } }[] };
    const draft = data.choices?.[0]?.message?.content?.trim();
    if (!draft) return NextResponse.json(base);
    const fallback = buildDraft(query, searchEvents(query));
    return NextResponse.json({
      ...base,
      draft,
      highlights: fallback.highlights,
      source: "openai",
      notice:
        "Borrador corto sobre las jugadas filtradas · Es una sugerencia: la decisión final es del cuerpo técnico.",
    });
  } catch {
    return NextResponse.json(base);
  }
}
