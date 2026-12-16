import { NextResponse } from "next/server";
import { spConfigured } from "@/lib/sp/store";

export const NO_STORE = { "Cache-Control": "private, no-store" };
export function spGuard(): NextResponse | null {
  if (!spConfigured()) return NextResponse.json({ error: "Pelota parada: configuración pendiente (base de datos)." }, { status: 503, headers: NO_STORE });
  return null;
}
export function str(v: unknown, max = 200): string {
  return typeof v === "string" ? v.trim().slice(0, max) : "";
}
export function fail(where: string, e: unknown, msg: string) {
  console.error("pelota-parada " + where, e instanceof Error ? e.message : e);
  return NextResponse.json({ error: msg }, { status: 502, headers: NO_STORE });
}
