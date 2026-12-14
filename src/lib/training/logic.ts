import type { FinalKeeper, KeeperLetter, Observation, Validation } from "./types";

export const KEEPER_ORDER: KeeperLetter[] = ["A", "B", "C", "D"];
export const BATCH_MAX_GAP_S = 15;
export const TEST_SAMPLE_SIZE = 20;

/** Última decisión vigente (no deshecha) por observación. */
export function currentDecisions(validations: Validation[]): Map<string, Validation> {
  const map = new Map<string, Validation>();
  for (const v of validations) {
    if (v.undone) continue;
    const prev = map.get(v.observation_id);
    if (!prev || v.validated_at > prev.validated_at || (v.validated_at === prev.validated_at && v.id > prev.id)) {
      map.set(v.observation_id, v);
    }
  }
  return map;
}

export function byCameraTime(a: Observation, b: Observation): number {
  if (a.camara !== b.camara) return a.camara.localeCompare(b.camara, "es", { numeric: true });
  if (a.observacion_s !== b.observacion_s) return a.observacion_s - b.observacion_s;
  return a.sort_order - b.sort_order;
}

function priorityRank(o: Observation): number {
  if (o.estado === "dudoso" && o.arquero) return 0;
  if (o.estado === "dudoso") return 1;
  if (o.estado === "sin asignar") return 2;
  return 3; // asignadas provisionales: fuera de la cola prioritaria
}

/** Las 194 prioritarias (dudosas con sugerencia → dudosas sin sugerencia → sin asignar), por cámara y tiempo. */
export function priorityList(obs: Observation[]): Observation[] {
  return obs
    .filter((o) => priorityRank(o) < 3)
    .sort((a, b) => priorityRank(a) - priorityRank(b) || byCameraTime(a, b));
}

/** Todas, con las asignadas provisionales al final. */
export function fullList(obs: Observation[]): Observation[] {
  return [...obs].sort((a, b) => priorityRank(a) - priorityRank(b) || byCameraTime(a, b));
}

/** Muestra fija de 20: repartida de forma pareja sobre la cola prioritaria completa. */
export function testSample(obs: Observation[]): Observation[] {
  const list = priorityList(obs);
  const n = list.length;
  if (n <= TEST_SAMPLE_SIZE) return list;
  const out: Observation[] = [];
  for (let i = 0; i < TEST_SAMPLE_SIZE; i++) out.push(list[Math.floor((i + 0.5) * (n / TEST_SAMPLE_SIZE))]);
  return out;
}

export interface Batch {
  key: string;
  camara: string;
  tipo_tarea: string;
  arquero: KeeperLetter;
  items: Observation[];
}

/**
 * Tandas: observaciones seguidas (sin ninguna otra observación en el medio) de la misma cámara
 * y ejercicio, con el mismo arquero sugerido, sin simultáneas y sin huecos de más de 15 s.
 * Solo se arman con observaciones todavía pendientes.
 */
export function buildBatches(obs: Observation[], decided: Map<string, Validation>): Batch[] {
  const sorted = [...obs].sort(byCameraTime);
  const batches: Batch[] = [];
  let run: Observation[] = [];
  const flush = () => {
    if (run.length >= 2) {
      const f = run[0];
      batches.push({ key: `${f.id}-${run[run.length - 1].id}`, camara: f.camara, tipo_tarea: f.tipo_tarea, arquero: f.arquero!, items: run });
    }
    run = [];
  };
  for (const o of sorted) {
    const eligible = !!o.arquero && !o.is_simultaneous && !decided.has(o.id);
    if (!eligible) {
      flush();
      continue;
    }
    const last = run[run.length - 1];
    if (
      last &&
      (last.camara !== o.camara ||
        last.tipo_tarea !== o.tipo_tarea ||
        last.arquero !== o.arquero ||
        o.observacion_s - last.observacion_s > BATCH_MAX_GAP_S)
    ) {
      flush();
    }
    run.push(o);
  }
  flush();
  return batches;
}

export function median(values: number[]): number | null {
  if (!values.length) return null;
  const s = [...values].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

export interface Progress {
  total: number;
  validated: number;
  descartadas: number;
  pending: number;
  priorityTotal: number;
  priorityPending: number;
  medianDecisionS: number | null;
  decisionsCount: number;
  acceptedPct: number | null;
  withSuggestion: number;
}

export function progress(obs: Observation[], validations: Validation[]): Progress {
  const cur = currentDecisions(validations);
  const prio = priorityList(obs);
  let validated = 0;
  let descartadas = 0;
  for (const v of cur.values()) {
    if (v.final_keeper === "descartada") descartadas++;
    else validated++;
  }
  const live = validations.filter((v) => !v.undone);
  const times = live.filter((v) => v.method === "individual" && v.decision_ms != null).map((v) => v.decision_ms! / 1000);
  const withSug = [...cur.values()].filter((v) => v.suggestion_original);
  const accepted = withSug.filter((v) => v.final_keeper === v.suggestion_original).length;
  return {
    total: obs.length,
    validated,
    descartadas,
    pending: obs.length - cur.size,
    priorityTotal: prio.length,
    priorityPending: prio.filter((o) => !cur.has(o.id)).length,
    medianDecisionS: median(times),
    decisionsCount: live.length,
    acceptedPct: withSug.length ? Math.round((accepted / withSug.length) * 100) : null,
    withSuggestion: withSug.length,
  };
}

/** Conteo por arquero: solo validadas y no descartadas. Sin depurar duplicados entre cámaras. */
export function perKeeperCounts(validations: Validation[]): Record<KeeperLetter, number> {
  const out: Record<KeeperLetter, number> = { A: 0, B: 0, C: 0, D: 0 };
  for (const v of currentDecisions(validations).values()) {
    if (v.final_keeper !== "descartada") out[v.final_keeper as KeeperLetter]++;
  }
  return out;
}

export function isFinalKeeper(v: unknown): v is FinalKeeper {
  return v === "A" || v === "B" || v === "C" || v === "D" || v === "descartada";
}

export function fmtTime(s: number): string {
  const m = Math.floor(s / 60);
  const r = s - m * 60;
  const sec = Number.isInteger(r) ? String(r).padStart(2, "0") : r.toFixed(1).padStart(4, "0");
  return `${m}:${sec}`;
}

export function cameraLabel(c: string): string {
  return c === "2" ? "Cámara 2" : `Cámara ${c}`;
}
