#!/usr/bin/env node
// Importador idempotente del piloto de Pelota Parada (modo local privado).
// Uso: node scripts/import-piloto-pelota-parada.mjs [ruta/a/eventos.json]
import { promises as fs } from "node:fs";
import path from "node:path";

const SOURCE_DIR = (process.env.SP_PILOTO_SOURCE_DIR || "/workspace/pf-pelota-parada/piloto-fuente").trim();
const DATA_DIR = (process.env.SP_PILOTO_DATA_DIR || "/workspace/pf-pelota-parada/piloto-data").trim();
const JSON_PATH = process.argv[2] ? path.resolve(process.argv[2]) : path.join(SOURCE_DIR, "eventos.json");
const DB_PATH = path.join(DATA_DIR, "piloto.json");

const VALID_TIPOS = new Set(["Córner", "Tiro libre", "Penal", "Lateral"]);

function slugifyMatch(nombre) {
  return nombre
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function inferFocusAndRival(partido) {
  const parts = partido
    .split(/[–—-]|\bvs\.?\b/i)
    .map((s) => s.trim())
    .filter(Boolean);
  const first = parts[0] || partido;
  const second = parts[1] || "";
  if (parts.some((p) => p.toLowerCase() === "argentina")) {
    return { equipo_foco: "Argentina", rival: parts.find((p) => p.toLowerCase() !== "argentina") || second };
  }
  if (parts.some((p) => p.toLowerCase() === "chelsea")) {
    return { equipo_foco: "Chelsea", rival: parts.find((p) => p.toLowerCase() !== "chelsea") || first };
  }
  return { equipo_foco: first, rival: second };
}

async function readDb() {
  try {
    return JSON.parse(await fs.readFile(DB_PATH, "utf8"));
  } catch (err) {
    if (err && err.code === "ENOENT") {
      return { schema_version: 1, updated_at: new Date().toISOString(), matches: [], events: [] };
    }
    throw err;
  }
}

async function main() {
  const raw = JSON.parse(await fs.readFile(JSON_PATH, "utf8"));
  if (!Array.isArray(raw)) throw new Error("eventos.json debe ser un array");

  const db = await readDb();
  const now = new Date().toISOString();
  const matchMap = new Map(db.matches.map((m) => [m.match_key, m]));
  const eventMap = new Map(db.events.map((e) => [e.event_code, e]));

  let matchesAdded = 0;
  let eventsAdded = 0;
  let eventsUpdated = 0;
  let preservedReviews = 0;
  const seen = new Set();

  const sourceRoot = path.resolve(SOURCE_DIR);

  for (const row of raw) {
    const code = String(row.id ?? "").trim();
    if (!/^[A-Za-z0-9_-]{1,32}$/.test(code)) throw new Error(`ID inválido: ${code}`);
    if (seen.has(code)) throw new Error(`ID duplicado en origen: ${code}`);
    seen.add(code);

    const inicio_s = Number(row.inicio);
    const referencia_s = Number(row.referencia);
    const fin_s = Number(row.fin);
    if (!(0 <= inicio_s && inicio_s < referencia_s && referencia_s < fin_s)) {
      throw new Error(`Tiempos inválidos en ${code}`);
    }
    const periodo = String(row.periodo ?? "").trim();
    if (periodo !== "1" && periodo !== "2") throw new Error(`Período inválido en ${code}`);

    const tipo = String(row.tipo ?? "").trim();
    if (!VALID_TIPOS.has(tipo)) throw new Error(`Tipo inválido en ${code}: ${tipo}`);

    const clipRel = String(row.clip ?? "").trim();
    const absClip = path.resolve(sourceRoot, clipRel);
    if (!absClip.startsWith(sourceRoot + path.sep)) throw new Error(`Ruta de clip insegura en ${code}`);
    const st = await fs.stat(absClip);
    if (!st.isFile()) throw new Error(`Clip faltante en ${code}: ${clipRel}`);

    const partido = String(row.partido ?? "").trim();
    const match_key = slugifyMatch(partido);
    const { equipo_foco, rival } = inferFocusAndRival(partido);

    if (!matchMap.has(match_key)) {
      matchMap.set(match_key, {
        match_key,
        nombre: partido,
        equipo_foco,
        rival,
        fuente: "importacion_local",
        created_at: now,
        updated_at: now,
      });
      matchesAdded++;
    } else {
      const prevMatch = matchMap.get(match_key);
      matchMap.set(match_key, { ...prevMatch, nombre: partido, equipo_foco, rival, updated_at: now });
    }

    const equipo_ejecutante = String(row.ataque ?? "").trim();
    const fase = equipo_ejecutante.toLowerCase() === equipo_foco.toLowerCase() ? "ataque" : "defensa";
    const referencia_clip_s = Math.max(0, referencia_s - inicio_s);
    const salto_clip_s = Math.max(0, referencia_clip_s - 2);
    const duracion_clip_s = Math.max(0, fin_s - inicio_s);

    const prev = eventMap.get(code);
    if (prev && (prev.estado !== "pendiente" || (prev.notas || "").trim().length > 0)) {
      preservedReviews++;
    }

    eventMap.set(code, {
      event_code: code,
      match_key,
      partido,
      equipo_foco,
      archivo_origen: String(row.archivo ?? "").trim(),
      periodo,
      equipo_ejecutante,
      fase,
      tipo,
      inicio_s,
      referencia_s,
      fin_s,
      referencia_clip_s,
      salto_clip_s,
      duracion_clip_s,
      titulo: String(row.titulo ?? "").trim(),
      clave: String(row.clave ?? "").trim(),
      clip_path: clipRel,
      estado: prev ? prev.estado : "pendiente",
      notas: prev ? prev.notas : "",
      revisado_at: prev ? prev.revisado_at : null,
      imported_at: now,
      updated_at: prev ? prev.updated_at : now,
    });
    if (prev) eventsUpdated++;
    else eventsAdded++;
  }

  await fs.mkdir(DATA_DIR, { recursive: true });
  const nextDb = {
    schema_version: 1,
    updated_at: now,
    matches: Array.from(matchMap.values()),
    events: Array.from(eventMap.values()).sort((a, b) => a.event_code.localeCompare(b.event_code)),
  };
  const tmp = `${DB_PATH}.${process.pid}.${Date.now()}.tmp`;
  await fs.writeFile(tmp, JSON.stringify(nextDb, null, 2) + "\n", "utf8");
  await fs.rename(tmp, DB_PATH);

  console.log(
    JSON.stringify({
      ok: true,
      dbPath: DB_PATH,
      matchesTotal: nextDb.matches.length,
      matchesAdded,
      eventsTotal: nextDb.events.length,
      eventsAdded,
      eventsUpdated,
      preservedReviews,
    }),
  );
}

main().catch((err) => {
  console.error("ERROR importando piloto:", err instanceof Error ? err.message : err);
  process.exit(1);
});
