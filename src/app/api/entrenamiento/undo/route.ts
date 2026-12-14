import { NextResponse } from "next/server";
import { NO_STORE, trainingGuard } from "@/lib/training/guard";
import { undoValidations } from "@/lib/training/store";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const blocked = trainingGuard();
  if (blocked) return blocked;
  let body: { ids?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "JSON inválido" }, { status: 400 });
  }
  const ids = Array.isArray(body.ids) ? body.ids.filter((x): x is number => Number.isInteger(x) && x > 0).slice(0, 60) : [];
  if (!ids.length) return NextResponse.json({ error: "Nada para deshacer." }, { status: 400 });
  try {
    const undone = await undoValidations(ids);
    return NextResponse.json({ undone }, { headers: NO_STORE });
  } catch (e) {
    console.error("entrenamiento/undo", e instanceof Error ? e.message : e);
    return NextResponse.json({ error: "No se pudo deshacer." }, { status: 502, headers: NO_STORE });
  }
}
