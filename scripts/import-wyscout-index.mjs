#!/usr/bin/env node
// Importador idempotente del índice Wyscout (PSV privado -> tabla sp_wyscout_index en Supabase).
// Uso: node scripts/import-wyscout-index.mjs <ruta-al-archivo.psv>
// Nunca imprime filas privadas ni credenciales en stdout.

import { promises as fs } from "node:fs";
import crypto from "node:crypto";

const filePath = process.argv[2];
if (!filePath) {
  console.error("Uso: node scripts/import-wyscout-index.mjs <ruta-al-archivo.psv>");
  process.exit(1);
}

const sbUrl = (process.env.SUPABASE_URL || "https://gwyigbthsegsclrgpoqg.supabase.co").replace(/\/$/, "");
const sbKey = (process.env.SUPABASE_SERVICE_KEY || process.env.SUPABASE_PF_SERVICE_KEY || "").trim();
if (!sbKey) {
  console.error("Falta SUPABASE_SERVICE_KEY / SUPABASE_PF_SERVICE_KEY en el entorno.");
  process.exit(1);
}

const TEAM_ALIASES = {
  brasil: ["brazil", "brasil"],
  uruguay: ["uruguay"],
  paraguay: ["paraguay"],
  argentina: ["argentina"],
};

function norm(s) {
  return String(s ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

function parseMatchAndScore(partidoMarcador, seleccionRef) {
  const commaIdx = partidoMarcador.lastIndexOf(",");
  const matchPart = commaIdx >= 0 ? partidoMarcador.slice(0, commaIdx).trim() : partidoMarcador.trim();
  const resultado = commaIdx >= 0 ? partidoMarcador.slice(commaIdx + 1).trim() : "";
  const teams = matchPart.split(/\s+[-–—]\s+/).map((t) => t.trim()).filter(Boolean);
  const aliases = TEAM_ALIASES[norm(seleccionRef)] || [norm(seleccionRef)];
  const rival = teams.find((t) => !aliases.includes(norm(t))) || teams[1] || matchPart;
  return { rival, resultado };
}

async function main() {
  const raw = await fs.readFile(filePath, "utf8");
  const lines = raw.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const rows = [];

  for (const line of lines) {
    const parts = line.split("|");
    if (parts.length < 6) throw new Error("Línea PSV inválida (se esperan 7 columnas separadas por |)");
    const seleccion_referencia = parts[0].trim();
    const fecha_proveedor = parts[1].trim();
    const partido_marcador = parts[2].trim();
    const tiempo_mmss = parts[3].trim();
    const tipo = parts[4].trim();
    const fase = parts[5].trim();
    const ejecutante = (parts[6] ?? "").trim();

    if (!/^\d{1,3}:\d{2}$/.test(tiempo_mmss)) {
      throw new Error("Formato de tiempo inválido (se espera mm:ss)");
    }
    if (fase !== "A favor" && fase !== "En contra") {
      throw new Error("Fase inválida (se espera 'A favor' o 'En contra')");
    }

    const { rival, resultado } = parseMatchAndScore(partido_marcador, seleccion_referencia);
    const ref_key = crypto
      .createHash("sha256")
      .update([seleccion_referencia, fecha_proveedor, partido_marcador, tiempo_mmss, tipo, fase, ejecutante].join("|"))
      .digest("hex")
      .slice(0, 24);

    rows.push({
      ref_key,
      seleccion_referencia,
      fecha_proveedor,
      partido_marcador,
      rival,
      resultado,
      tiempo_mmss,
      tipo,
      fase,
      ejecutante,
      fuente: "wyscout_observado",
    });
  }

  const res = await fetch(`${sbUrl}/rest/v1/sp_wyscout_index?on_conflict=ref_key`, {
    method: "POST",
    headers: {
      apikey: sbKey,
      ...(sbKey.startsWith("eyJ") ? { Authorization: "Bearer " + sbKey } : {}),
      "Content-Type": "application/json",
      Prefer: "resolution=merge-duplicates,return=minimal",
    },
    body: JSON.stringify(rows),
  });
  if (!res.ok) {
    throw new Error("Error Supabase upsert sp_wyscout_index: " + res.status);
  }

  const counts = {};
  for (const r of rows) counts[r.seleccion_referencia] = (counts[r.seleccion_referencia] || 0) + 1;
  console.log(JSON.stringify({ ok: true, processed: rows.length, counts }));
}

main().catch((err) => {
  console.error("ERROR:", err instanceof Error ? err.message : err);
  process.exit(1);
});
