import { ACTION_LABEL, ACTION_SHORT, actionLabelFor, actionsForGroup } from "./catalog";
import { events, isRealEvent, matchById, playerById } from "./fixture";
import type { ActionKey, AskResult, EventClip } from "./types";

function fold(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/[^a-z0-9#\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const ACTION_TERMS: { action: ActionKey; terms: string[] }[] = [
  { action: "atajada_primer_palo", terms: ["primer palo", "palo cercano", "remate al primer palo"] },
  { action: "atajada_mano_cambiada", terms: ["mano cambiada", "mano menos habil", "desvio", "desvios", "mano opuesta"] },
  { action: "atajada_mano_a_mano", terms: ["mano a mano", "manoamano", "1 vs 1", "1vs1", "uno contra uno", "achique", "duelo", "duelos"] },
  { action: "salida_aerea", terms: ["salida aerea", "salidas aereas", "salida con punos", "centros", "centro aereo", "centros aereos", "centro colgado"] },
  { action: "salida_pies", terms: ["salida a los pies", "salidas a los pies", "salida con los pies", "sale a los pies", "salida del arco", "salidas del arco", "balon dividido"] },
  { action: "distribucion_presion", terms: ["distribucion", "juego con los pies", "juegos con los pies", "bajo presion", "pase largo", "pase corto", "pase medio", "pases", "pies"] },
  { action: "penal", terms: ["penal", "penales", "penalty"] },
  { action: "corner_favor_cerrado", terms: ["corner a favor cerrado", "corners a favor cerrados"] },
  { action: "corner_favor_abierto", terms: ["corner a favor abierto"] },
  { action: "corner_favor_corto", terms: ["corner a favor corto", "jugada corta"] },
  { action: "corner_favor_primer_palo", terms: ["corner a favor primer palo"] },
  { action: "corner_favor_segundo_palo", terms: ["corner a favor segundo palo"] },
  { action: "corner_favor_centro", terms: ["corner a favor centro", "centro al area"] },
  { action: "corner_contra_cerrado", terms: ["corner en contra cerrado", "corner contra cerrado"] },
  { action: "corner_contra_abierto", terms: ["corner en contra abierto", "corner contra abierto"] },
  { action: "corner_contra_corto", terms: ["corner en contra corto"] },
  { action: "corner_contra_primer_palo", terms: ["corner en contra primer palo", "corner al primer palo"] },
  { action: "corner_contra_segundo_palo", terms: ["corner en contra segundo palo", "corner al segundo palo"] },
  { action: "tiro_libre_lateral", terms: ["tiro libre lateral", "tiros libres laterales", "falta lateral", "faltas laterales"] },
  { action: "tiro_libre_frontal", terms: ["tiro libre frontal", "tiros libres frontales", "falta centrada", "faltas centradas", "falta frontal"] },
  { action: "marca_zona", terms: ["marca", "marcas", "zona", "zonas", "barrera", "defensa del espacio"] },
  { action: "gol_recibido", terms: ["gol recibido", "goles recibidos", "gol 3 0", "3 0", "90+4", "90 + 4", "anadido"] },
];

function detectPlayers(q: string): string[] {
  const ids = new Set<string>();
  if (/(dibu|emiliano|martinez)/.test(q) || /(brentford|chelsea)/.test(q)) {
    ids.add("gk-dibu");
  }
  if (/(messi|pelota parada a favor)/.test(q) || (/(benin)/.test(q) && /(corner|tiro libre|tiros libres|pelota parada|messi|gol|penal|penales)/.test(q) && !/(dibu|emiliano|martinez)/.test(q))) {
    ids.add("team-arg-pelota-parada");
  }
  if (/(arquero\s*#?\s*1\b|#\s*1\b|arquero 1)/.test(q) && !/12/.test(q.match(/arquero\s*#?\s*1\d?/)?.[0] ?? "")) {
    if (/(#\s*1\b|arquero\s*#?\s*1\b)/.test(q) && !/#\s*12/.test(q) && !/arquero\s*#?\s*12/.test(q) && !/(dibu|emiliano|martinez|brentford|chelsea)/.test(q)) {
      ids.add("gk-1");
    }
  }
  if (/#\s*12|arquero\s*#?\s*12/.test(q)) ids.add("gk-12");
  if (/#\s*8|volante\s*#?\s*8/.test(q)) ids.add("mid-8");
  if (/#\s*9|delantero\s*#?\s*9/.test(q)) ids.add("fwd-9");
  if (/#\s*1\b/.test(q) && !/#\s*12/.test(q) && !/arquero\s*#?\s*12/.test(q) && /arquero|#\s*1/.test(q) && !/(dibu|emiliano|martinez|brentford|chelsea)/.test(q)) {
    ids.add("gk-1");
  }
  return [...ids];
}

function detectMatches(q: string): string[] {
  const ids: string[] = [];
  if (/(benin)/.test(q)) ids.push("m-argentina-benin-2026-10-06");
  if (/(brentford)/.test(q)) ids.push("m-brentford-chelsea-2026-09-18");
  return ids;
}

function lastNMatches(q: string): number | null {
  const m = q.match(/ultimos?\s+(\d+)\s+partidos?/);
  if (m) return Number(m[1]);
  if (/ultimo partido/.test(q)) return 1;
  return null;
}

function detectActions(q: string): ActionKey[] {
  const found: ActionKey[] = [];
  const feetExit = /salidas? (a|con) los pies|sale a los pies/.test(q);
  for (const row of ACTION_TERMS) {
    // "salida a los pies" es una salida, no una distribución: no dejar que "pies" la arrastre.
    const terms = row.action === "distribucion_presion" && feetExit ? row.terms.filter((t) => t !== "pies") : row.terms;
    if (terms.some((t) => q.includes(t))) found.push(row.action);
  }
  if (found.length === 0 && /\batajadas?\b/.test(q)) {
    found.push("atajada_primer_palo", "atajada_mano_cambiada", "atajada_mano_a_mano");
  }
  if (found.length === 0 && /\bsalidas?\b/.test(q)) found.push("salida_aerea", "salida_pies");
  if (found.length === 0 && /\btiros? libres?\b/.test(q)) found.push("tiro_libre_lateral", "tiro_libre_frontal");
  if (found.length === 0 && /\bfaltas?\b/.test(q)) found.push("tiro_libre_lateral", "tiro_libre_frontal");
  if (/\bremates?\b/.test(q)) for (const k of ["atajada_primer_palo", "atajada_mano_cambiada"] as ActionKey[]) if (!found.includes(k)) found.push(k);
  // ABP ofensivo / defensivo (vocabulario del Departamento de Arqueros/as)
  if (/\babp ofensiv/.test(q)) return [...new Set([...found, ...actionsForGroup("pelota_parada").filter((a) => a.startsWith("corner_favor"))])];
  if (/\babp defensiv/.test(q)) {
    const def = actionsForGroup("pelota_parada").filter((a) => a.startsWith("corner_contra") || a === "marca_zona");
    const narrowed = found.filter((a) => def.includes(a));
    return narrowed.length ? narrowed : def;
  }
  if (/\bpelota parada\b|\bset piece\b|\bbalón parado\b|\bbalon parado\b|\babp\b/.test(q)) {
    return [...new Set([...found, ...actionsForGroup("pelota_parada")])];
  }
  if (/\bcorners?\b|\bcórners?\b/.test(q) && found.length === 0) {
    if (/a favor|favor/.test(q)) {
      return actionsForGroup("pelota_parada").filter((a) => a.startsWith("corner_favor"));
    }
    if (/en contra|contra/.test(q)) {
      return actionsForGroup("pelota_parada").filter((a) => a.startsWith("corner_contra"));
    }
    return actionsForGroup("pelota_parada").filter((a) => a.startsWith("corner_"));
  }
  return found;
}

function tokenize(q: string): string[] {
  return q.split(" ").filter((t) => t.length > 2 && !["todas", "todos", "del", "las", "los", "una", "para", "con", "por", "que", "como", "mostrame", "mostrar", "quiero", "sobre"].includes(t));
}

export function searchEvents(query: string, pool: EventClip[] = events): EventClip[] {
  const q = fold(query);
  if (!q) return [];

  const playerIds = detectPlayers(q);
  const nMatches = lastNMatches(q);
  const actions = detectActions(q);
  const wantPressure = /bajo presion|presion/.test(q);
  const loss = /perdida de referencia/.test(q);

  let result = pool.slice();
  const matchIds = detectMatches(q);
  if (matchIds.length) result = result.filter((e) => matchIds.includes(e.matchId));
  if (playerIds.length) result = result.filter((e) => playerIds.includes(e.playerId));
  if (nMatches) {
    const sampleOnly = result.filter((e) => matchById(e.matchId)?.source !== "real");
    const realOnly = result.filter((e) => matchById(e.matchId)?.source === "real");
    if (playerIds.includes("gk-dibu") && !playerIds.some((id) => id !== "gk-dibu")) {
      // Un solo partido real analizado: no recortar ni mezclar con la muestra.
      result = realOnly.length ? realOnly : result;
    } else {
      const basis = sampleOnly.length ? sampleOnly : result;
      const maxSeq = Math.max(...basis.map((e) => matchById(e.matchId)?.sequence ?? 0));
      const minSeq = maxSeq - nMatches + 1;
      result = basis.filter((e) => (matchById(e.matchId)?.sequence ?? 0) >= minSeq);
    }
  }
  if (actions.length) result = result.filter((e) => actions.includes(e.action));
  if (wantPressure) {
    const pressed = result.filter((e) => e.pressure || e.tags.some((t) => fold(t).includes("presion")));
    if (pressed.length) result = pressed;
  }
  if (loss) {
    const lost = result.filter((e) => e.tags.some((t) => fold(t).includes("perdida de referencia")));
    if (lost.length) result = lost;
  }

  const tokens = tokenize(q);
  const scored = result.map((e) => {
    const hay = fold(
      [e.title, e.detail, e.tags.join(" "), ACTION_LABEL[e.action], ACTION_SHORT[e.action], actionLabelFor(e), playerById(e.playerId)?.displayName, matchById(e.matchId)?.label].join(" "),
    );
    let score = 0;
    for (const t of tokens) if (hay.includes(t)) score += 2;
    if (actions.includes(e.action)) score += 5;
    if (playerIds.includes(e.playerId)) score += 4;
    if (wantPressure && e.pressure) score += 3;
    return { e, score };
  });

  const useful = scored.filter((s) => s.score > 0 || actions.length || playerIds.length);
  // Primero los clips reales (partidos analizados), después la muestra; dentro de cada grupo, por relevancia.
  useful.sort(
    (a, b) =>
      Number(isRealEvent(b.e)) - Number(isRealEvent(a.e)) ||
      b.score - a.score ||
      a.e.matchClockSeconds - b.e.matchClockSeconds,
  );
  return useful.map((s) => s.e);
}

export function buildDraft(query: string, clips: EventClip[]): { draft: string; highlights: string[] } {
  if (!clips.length) {
    return {
      draft:
        "No encontré jugadas etiquetadas para esa consulta. Probá con Dibu en Brentford vs Chelsea, el ABP a favor contra Benín, un arquero de muestra (#1 o #12), duelos, centros, juego con los pies o ABP defensivo.",
      highlights: [],
    };
  }

  const players = [...new Set(clips.map((c) => playerById(c.playerId)?.displayName ?? c.playerId))];
  const matches = [...new Set(clips.map((c) => matchById(c.matchId)?.label ?? c.matchId))];
  const pressure = clips.filter((c) => c.pressure);
  const losses = clips.filter((c) => c.tags.some((t) => fold(t).includes("perdida de referencia")));
  const byAction = new Map<string, number>();
  for (const c of clips) byAction.set(ACTION_SHORT[c.action], (byAction.get(ACTION_SHORT[c.action]) ?? 0) + 1);
  const actionSummary = [...byAction.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([label, n]) => `${n} ${label.toLowerCase()}`)
    .join(", ");

  const subject = players.length === 1 ? players[0] : players.join(" y ");
  const lines: string[] = [];
  lines.push(
    `${subject}: ${clips.length} acci${clips.length === 1 ? "ón" : "ones"} (${actionSummary}) en ${matches.join(", ")}.`,
  );
  if (pressure.length) {
    lines.push(
      `${pressure.length} con presión: sugiero revisarlas primero.`,
    );
  }
  const highlights: string[] = [];
  if (losses.length) {
    const tip = `Sugerencia: ver ${losses.length === 1 ? "el clip" : `los ${losses.length} clips`} con pérdida de referencia en ABP.`;
    lines.push(tip);
    highlights.push(tip);
  } else {
    const first = clips[0];
    const tip = `Sugerencia: empezar por “${first.title}” (${playerById(first.playerId)?.displayName} · ${matchById(first.matchId)?.label} · ${first.matchClock}).`;
    lines.push(tip);
    highlights.push(tip);
  }

  return { draft: lines.join(" "), highlights };
}

export function askDeterministic(query: string): AskResult {
  const clips = searchEvents(query);
  const { draft, highlights } = buildDraft(query, clips);
  return {
    query,
    clips,
    draft,
    highlights,
    source: "deterministic",
    notice:
      "Borrador corto para el E.A. · La IA ordena la evidencia y sugiere; la decisión final es del cuerpo técnico.",
  };
}
