import { NextResponse } from "next/server";
import { TRAINING_PENDING_MESSAGE, trainingConfigMissing } from "./config";

/** Corta cualquier respuesta de Entrenamiento si falta configuración (contraseña o acceso privado). */
export function trainingGuard(): NextResponse | null {
  if (trainingConfigMissing().length) {
    return NextResponse.json({ error: "configuración pendiente", message: TRAINING_PENDING_MESSAGE }, { status: 503 });
  }
  return null;
}

export const NO_STORE = { "Cache-Control": "private, no-store" };
