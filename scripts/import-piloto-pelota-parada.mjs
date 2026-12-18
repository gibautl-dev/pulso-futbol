#!/usr/bin/env node
// Importador incremental e idempotente del piloto de Pelota Parada.
// Uso:
//   node scripts/import-piloto-pelota-parada.mjs [ruta/a/eventos.json] [--source-dir=/ruta] [--data-dir=/ruta] [--regen-thumbs] [--upload-supabase]
//
// Características:
// - Soporta lotes incrementales con el mismo formato (eventos.json + clips/).
// - Nunca duplica partidos (match_key) ni jugadas (event_code).
// - Conserva 100% de estado, notas y revisado_at al reimportar.
// - Clasifica explícitamente ambito ('seleccion' | 'club') sin mezclarlos.
// - Genera automáticamente miniaturas JPG reales (480 px) con ffmpeg en thumbs/<event_code>.jpg.
// - Con --upload-supabase sube clips + thumbs/<clip_basename>.jpg al bucket privado sp-pilot-clips y hace upsert en Supabase conservando revisiones.

import { promises as fs } from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";

const args = process.argv.slice(2);
const flags = new Set(args.filter((a) => a.startsWith("--")));
const kv = Object.fromEntries(
  args
    .filter((a) => a.startsWith("--") && a.includes("="))
    .map((a) => {
      const i = a.indexOf("=");
      return [a.slice(2, i), a.slice(i + 1)];
    }),
);
const positional = args.filter((a) => !a.startsWith("--"));

const SOURCE_DIR = (kv["source-dir"] || process.env.SP_PILOTO_SOURCE_DIR || "/workspace/pf-pelota-parada/piloto-fuente").trim();
const DATA_DIR = (kv["data-dir"] || process.env.SP_PILOTO_DATA_DIR || "/workspace/pf-pelota-parada/piloto-data").trim();
const JSON_PATH = positional[0] ? path.resolve(positional[0]) : path.join(SOURCE_DIR, "eventos.json");
const DB_PATH = path.join(DATA_DIR, "piloto.json");
const REGEN_THUMBS = flags.has("--regen-thumbs");
const UPLOAD_SUPABASE = flags.has("--upload-supabase");
const SKIP_THUMBS = flags.has("--skip-thumbs");

const VALID_TIPOS = new Set(["Córner", "Tiro libre", "Penal", "Lateral"]);
const KNOWN_NATIONAL_TEAMS = new Set([
  "argentina", "benin", "paraguay", "brasil", "brazil", "uruguay", "colombia", "chile",
  "ecuador", "peru", "bolivia", "venezuela", "espana", "spain", "francia", "france",
  "inglaterra", "england", "alemania", "germany", "portugal", "italia", "italy",
  "paises bajos", "holanda", "netherlands", "croacia", "croatia", "marruecos", "morocco",
  "japon", "japan", "mexico", "estados unidos", "usa", "canada", "costa rica", "panama",
]);

function norm(s) {
  return String(s ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

function slugifyMatch(nombre) {
  return norm(nombre)
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function splitMatchTeams(partido) {
  return partido
    .split(/[–—-]|\bvs\.?\b/i)
    .map((s) => s.trim())
    .filter(Boolean);
}

function inferScope(partido, explicit) {
  const e = norm(explicit);
  if (e === "seleccion") return "seleccion";
  if (e === "club" || e === "clubes") return "club";
  const parts = splitMatchTeams(partido);
  if (parts.some((p) => KNOWN_NATIONAL_TEAMS.has(norm(p)))) return "seleccion";
  return "club";
}

function inferFocusAndRival(partido) {
  const parts = splitMatchTeams(partido);
  const first = parts[0] || partido;
  const second = parts[1] || "";
  if (parts.some((p) => norm(p) === "argentina")) {
    return { equipo_foco: "Argentina", rival: parts.find((p) => norm(p) !== "argentina") || second };
  }
  if (parts.some((p) => norm(p) === "chelsea")) {
    return { equipo_foco: "Chelsea", rival: parts.find((p) => norm(p) !== "chelsea") || first };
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

async function ensureThumbnail(sourceRoot, code, absClip, referenciaClipS, duracionClipS) {
  const thumbsDir = path.join(sourceRoot, "thumbs");
  await fs.mkdir(thumbsDir, { recursive: true });
  const outPath = path.join(thumbsDir, `${code}.jpg`);
  if (!REGEN_THUMBS) {
    try {
      const st = await fs.stat(outPath);
      if (st.isFile() && st.size > 0) return { path: outPath, generated: false };
    } catch {
      /* generar */
    }
  }
  const seek = referenciaClipS > 0 && referenciaClipS < duracionClipS ? referenciaClipS : Math.floor(Math.max(1, duracionClipS) / 2);
  execFileSync("ffmpeg", [
    "-loglevel", "error", "-y",
    "-ss", String(seek), "-i", absClip,
    "-frames:v", "1", "-vf", "scale=480:-2", "-q:v", "4",
    outPath,
  ]);
  return { path: outPath, generated: true };
}

async function uploadToSupabase(items, sourceRoot) {
  const sbUrl = (process.env.SUPABASE_URL || "https://gwyigbthsegsclrgpoqg.supabase.co").replace(/\/$/, "");
  const sbKey = (process.env.SUPABASE_SERVICE_KEY || process.env.SUPABASE_PF_SERVICE_KEY || "").trim();
  if (!sbKey) throw new Error("Falta SUPABASE_SERVICE_KEY / SUPABASE_PF_SERVICE_KEY para --upload-supabase");

  const authHeaders = {
    apikey: sbKey,
    ...(sbKey.startsWith("eyJ") ? { Authorization: "Bearer " + sbKey } : {}),
  };

  let clipsUploaded = 0;
  let thumbsUploaded = 0;

  for (const item of items) {
    const clipData = await fs.readFile(item.absClip);
    const upClip = await fetch(`${sbUrl}/storage/v1/object/sp-pilot-clips/${item.clipRel}`, {
      method: "POST",
      headers: { ...authHeaders, "Content-Type": "video/mp4", "x-upsert": "true" },
      body: clipData,
    });
    if (!upClip.ok) throw new Error(`Error subiendo clip ${item.code}: ${upClip.status}`);
    clipsUploaded++;

    if (item.thumbPath) {
      const thumbData = await fs.readFile(item.thumbPath);
      const thumbObj = `thumbs/${path.basename(item.clipRel, ".mp4")}.jpg`;
      const upThumb = await fetch(`${sbUrl}/storage/v1/object/sp-pilot-clips/${thumbObj}`, {
        method: "POST",
        headers: { ...authHeaders, "Content-Type": "image/jpeg", "x-upsert": "true" },
        body: thumbData,
      });
      if (!upThumb.ok) throw new Error(`Error subiendo miniatura ${item.code}: ${upThumb.status}`);
      thumbsUploaded++;
    }
  }

  // Upsert idempotente de partidos y eventos (conservando estado, notas y revisado_at)
  const now = new Date().toISOString();
  const matchMap = new Map();
  for (const it of items) {
    matchMap.set(it.match.match_key, {
      match_key: it.match.match_key,
      nombre: it.match.nombre,
      equipo_foco: it.match.equipo_foco,
      rival: it.match.rival,
      fuente: "importacion_local",
      updated_at: now,
    });
  }
  const mRes = await fetch(`${sbUrl}/rest/v1/sp_pilot_matches?on_conflict=match_key`, {
    method: "POST",
    headers: { ...authHeaders, "Content-Type": "application/json", Prefer: "resolution=merge-duplicates,return=representation" },
    body: JSON.stringify(Array.from(matchMap.values())),
  });
  if (!mRes.ok) throw new Error(`Error upsert sp_pilot_matches: ${mRes.status}`);
  const allMatches = await (await fetch(`${sbUrl}/rest/v1/sp_pilot_matches?select=id,match_key`, { headers: authHeaders })).json();
  const matchId = new Map(allMatches.map((m) => [m.match_key, m.id]));

  const existing = await (await fetch(`${sbUrl}/rest/v1/sp_pilot_events?select=event_code,estado,notas&limit=5000`, { headers: authHeaders })).json();
  const existingMap = new Map(existing.map((e) => [e.event_code, e]));

  let inserted = 0;
  let updated = 0;
  let preserved = 0;

  for (const it of items) {
    const meta = {
      match_id: matchId.get(it.match.match_key),
      archivo_origen: it.event.archivo_origen,
      periodo: it.event.periodo,
      equipo_ejecutante: it.event.equipo_ejecutante,
      fase: it.event.fase,
      tipo: it.event.tipo,
      inicio_s: it.event.inicio_s,
      referencia_s: it.event.referencia_s,
      fin_s: it.event.fin_s,
      titulo: it.event.titulo,
      clave: it.event.clave,
      clip_path: it.event.clip_path,
      imported_at: now,
      updated_at: now,
    };
    const prev = existingMap.get(it.code);
    if (prev) {
      if (prev.estado !== "pendiente" || (prev.notas || "").trim()) preserved++;
      const pRes = await fetch(`${sbUrl}/rest/v1/sp_pilot_events?event_code=eq.${encodeURIComponent(it.code)}`, {
        method: "PATCH",
        headers: { ...authHeaders, "Content-Type": "application/json", Prefer: "return=minimal" },
        body: JSON.stringify(meta),
      });
      if (!pRes.ok) throw new Error(`Error PATCH ${it.code}: ${pRes.status}`);
      updated++;
    } else {
      const iRes = await fetch(`${sbUrl}/rest/v1/sp_pilot_events`, {
        method: "POST",
        headers: { ...authHeaders, "Content-Type": "application/json", Prefer: "return=minimal" },
        body: JSON.stringify({ event_code: it.code, ...meta, estado: "pendiente", notas: "" }),
      });
      if (!iRes.ok) throw new Error(`Error INSERT ${it.code}: ${iRes.status}`);
      inserted++;
    }
  }

  return { clipsUploaded, thumbsUploaded, inserted, updated, preserved };
}

async function main() {
  const raw = JSON.parse(await fs.readFile(JSON_PATH, "utf8"));
  if (!Array.isArray(raw)) throw new Error("eventos.json debe ser un array");

  const db = await readDb();
  const now = new Date().toISOString();
  const matchMap = new Map(db.matches.map((m) => [m.match_key, { ...m, ambito: inferScope(m.nombre, m.ambito) }]));
  const eventMap = new Map(db.events.map((e) => [e.event_code, { ...e, ambito: inferScope(e.partido, e.ambito) }]));

  let matchesAdded = 0;
  let eventsAdded = 0;
  let eventsUpdated = 0;
  let preservedReviews = 0;
  let thumbsGenerated = 0;
  const seen = new Set();
  const processed = [];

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
    const ambito = inferScope(partido, row.ambito);

    let matchObj;
    if (!matchMap.has(match_key)) {
      matchObj = {
        match_key,
        nombre: partido,
        equipo_foco,
        rival,
        ambito,
        fuente: "importacion_local",
        created_at: now,
        updated_at: now,
      };
      matchMap.set(match_key, matchObj);
      matchesAdded++;
    } else {
      const prevMatch = matchMap.get(match_key);
      matchObj = { ...prevMatch, nombre: partido, equipo_foco, rival, ambito, updated_at: now };
      matchMap.set(match_key, matchObj);
    }

    const equipo_ejecutante = String(row.ataque ?? "").trim();
    const fase = norm(equipo_ejecutante) === norm(equipo_foco) ? "ataque" : "defensa";
    const referencia_clip_s = Math.max(0, referencia_s - inicio_s);
    const salto_clip_s = Math.max(0, referencia_clip_s - 2);
    const duracion_clip_s = Math.max(0, fin_s - inicio_s);

    let thumbPath = null;
    if (!SKIP_THUMBS) {
      const t = await ensureThumbnail(sourceRoot, code, absClip, referencia_clip_s, duracion_clip_s);
      thumbPath = t.path;
      if (t.generated) thumbsGenerated++;
    }

    const prev = eventMap.get(code);
    if (prev && (prev.estado !== "pendiente" || (prev.notas || "").trim().length > 0)) {
      preservedReviews++;
    }

    const prep_s = row.prep_s !== undefined && row.prep_s !== "" ? Number(row.prep_s) : null;
    const resol_s = row.resol_s !== undefined && row.resol_s !== "" ? Number(row.resol_s) : null;

    const eventObj = {
      event_code: code,
      match_key,
      partido,
      ambito,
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
      prep_s: Number.isFinite(prep_s) ? prep_s : null,
      resol_s: Number.isFinite(resol_s) ? resol_s : null,
      titulo: String(row.titulo ?? "").trim(),
      clave: String(row.clave ?? "").trim(),
      clip_path: clipRel,
      estado: prev ? prev.estado : "pendiente",
      notas: prev ? prev.notas : "",
      revisado_at: prev ? prev.revisado_at : null,
      imported_at: now,
      updated_at: prev ? prev.updated_at : now,
    };

    eventMap.set(code, eventObj);
    if (prev) eventsUpdated++;
    else eventsAdded++;

    processed.push({ code, clipRel, absClip, thumbPath, match: matchObj, event: eventObj });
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

  let supabaseResult = null;
  if (UPLOAD_SUPABASE) {
    supabaseResult = await uploadToSupabase(processed, sourceRoot);
  }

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
      thumbsGenerated,
      supabaseResult,
    }),
  );
}

main().catch((err) => {
  console.error("ERROR importando piloto:", err instanceof Error ? err.message : err);
  process.exit(1);
});
