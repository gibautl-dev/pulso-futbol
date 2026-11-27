import { NextResponse } from "next/server";
import { ACTION_LABEL } from "@/lib/catalog";
import { matchById, playerById } from "@/lib/fixture";
import { askDeterministic, buildDraft, searchEvents } from "@/lib/query";

export const runtime = "nodejs";

type Body = { query?: string };

export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as Body;
  const query = (body.query ?? "").trim();
  if (!query) {
    return NextResponse.json({ error: "Falta la consulta." }, { status: 400 });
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
      action: ACTION_LABEL[c.action],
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
        messages: [
          {
            role: "system",
            content:
              "Sos un asistente para el cuerpo técnico de fútbol. Redactá un borrador breve en español rioplatense (máximo 3 oraciones) a partir SOLO de las jugadas provistas. No inventes clips, nombres reales, ni métricas que no estén en la evidencia. Dejá claro que es un borrador y que la decisión es del cuerpo técnico.",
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
        "Borrador generado sobre las jugadas filtradas · Revisar antes de la charla · La decisión final es del cuerpo técnico.",
    });
  } catch {
    return NextResponse.json(base);
  }
}
