import { NextResponse } from "next/server";
import { isArsenalCornerId } from "@/lib/pelota-parada/arsenal-ideas";
import {
  arsenalStoreConfigured,
  listSavedArsenalIdeas,
  removeSavedArsenalIdea,
  saveArsenalIdea,
} from "@/lib/pelota-parada/arsenal-saved-store";
import { PILOT_NO_STORE, requirePilotAuth } from "@/lib/pelota-parada/piloto-auth";

export const dynamic = "force-dynamic";

function dbGuard(): NextResponse | null {
  if (!arsenalStoreConfigured()) {
    return NextResponse.json(
      { error: "Guardado de ideas: configuración de base de datos pendiente." },
      { status: 503, headers: PILOT_NO_STORE },
    );
  }
  return null;
}

export async function GET(req: Request) {
  const auth = requirePilotAuth(req);
  if (auth) return auth;
  const blocked = dbGuard();
  if (blocked) return blocked;
  try {
    const items = await listSavedArsenalIdeas();
    return NextResponse.json(
      { items, savedKeys: items.map((i) => i.idea_key) },
      { headers: PILOT_NO_STORE },
    );
  } catch (e) {
    console.error("arsenal-saved GET", e instanceof Error ? e.message : e);
    return NextResponse.json(
      { error: "No se pudieron cargar las ideas guardadas para entrenamiento." },
      { status: 502, headers: PILOT_NO_STORE },
    );
  }
}

export async function POST(req: Request) {
  const auth = requirePilotAuth(req);
  if (auth) return auth;
  const blocked = dbGuard();
  if (blocked) return blocked;
  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "JSON inválido." }, { status: 400, headers: PILOT_NO_STORE });
  }
  const ideaKey = body.idea_key;
  if (!isArsenalCornerId(ideaKey)) {
    return NextResponse.json(
      { error: "Ficha de Arsenal inválida." },
      { status: 400, headers: PILOT_NO_STORE },
    );
  }
  const notes = typeof body.notes === "string" ? body.notes : null;
  try {
    const saved = await saveArsenalIdea(ideaKey, notes);
    const items = await listSavedArsenalIdeas();
    return NextResponse.json(
      { saved, items, savedKeys: items.map((i) => i.idea_key) },
      { status: 200, headers: PILOT_NO_STORE },
    );
  } catch (e) {
    console.error("arsenal-saved POST", e instanceof Error ? e.message : e);
    return NextResponse.json(
      { error: "No se pudo guardar la ficha para entrenamiento." },
      { status: 502, headers: PILOT_NO_STORE },
    );
  }
}

export async function DELETE(req: Request) {
  const auth = requirePilotAuth(req);
  if (auth) return auth;
  const blocked = dbGuard();
  if (blocked) return blocked;

  const url = new URL(req.url);
  let ideaKey: unknown = url.searchParams.get("idea_key");
  if (!ideaKey) {
    try {
      const body = (await req.json()) as Record<string, unknown>;
      ideaKey = body.idea_key;
    } catch {
      /* sin body */
    }
  }
  if (!isArsenalCornerId(ideaKey)) {
    return NextResponse.json(
      { error: "Indicá una ficha válida para quitar." },
      { status: 400, headers: PILOT_NO_STORE },
    );
  }
  try {
    await removeSavedArsenalIdea(ideaKey);
    const items = await listSavedArsenalIdeas();
    return NextResponse.json(
      { removed: ideaKey, items, savedKeys: items.map((i) => i.idea_key) },
      { status: 200, headers: PILOT_NO_STORE },
    );
  } catch (e) {
    console.error("arsenal-saved DELETE", e instanceof Error ? e.message : e);
    return NextResponse.json(
      { error: "No se pudo quitar la ficha guardada." },
      { status: 502, headers: PILOT_NO_STORE },
    );
  }
}
