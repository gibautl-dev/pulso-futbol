import type { WyscoutIndexItem } from "./wyscout-index";

export type MatchPeriod = "1T" | "2T";

export interface PeriodCalibration {
  anchorVideoSec: number;
  anchorMatchSec: number;
  mode: "start" | "known";
  updatedAt: number;
}

export interface SessionSyncState {
  /** Keyed by matchKey -> { "1T"?: PeriodCalibration, "2T"?: PeriodCalibration } */
  calibrations: Record<string, Partial<Record<MatchPeriod, PeriodCalibration>>>;
  /** Keyed by item.ref_key -> "1T" | "2T" */
  periodOverrides: Record<string, MatchPeriod>;
}

const SESSION_KEY = "pf_wyscout_local_sync_v1";

export function getMatchKey(item: Pick<WyscoutIndexItem, "fecha_proveedor" | "partido_marcador">): string {
  return `${item.fecha_proveedor}|${item.partido_marcador}`;
}

export function parseMmSsStrict(raw: string): number | null {
  const trimmed = raw.trim();
  const m = /^(\d{1,3}):([0-5]\d)$/.exec(trimmed);
  if (!m) return null;
  const mins = Number(m[1]);
  const secs = Number(m[2]);
  if (!Number.isFinite(mins) || !Number.isFinite(secs)) return null;
  return mins * 60 + secs;
}

export function formatSecToMmSs(sec: number): string {
  if (!Number.isFinite(sec)) return "--:--";
  const sign = sec < 0 ? "-" : "";
  const abs = Math.abs(Math.round(sec));
  const m = Math.floor(abs / 60);
  const s = abs % 60;
  return `${sign}${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

/** 45:00 to 49:xx is ambiguous between 1T added time (45+) and start of 2T. Never assume 2T blindly. */
export function isAmbiguous45Plus(mmss: string): boolean {
  const sec = parseMmSsStrict(mmss);
  if (sec === null) return false;
  return sec >= 45 * 60 && sec < 50 * 60;
}

export function getDefaultPeriod(mmss: string): MatchPeriod | null {
  const sec = parseMmSsStrict(mmss);
  if (sec === null) return null;
  if (sec < 45 * 60) return "1T";
  if (sec >= 50 * 60) return "2T";
  return null; // 45:00..49:xx requires explicit confirmation
}

export function getContrastedPeriod(
  item: Pick<WyscoutIndexItem, "periodo_contrastado">,
): MatchPeriod | null {
  return item.periodo_contrastado === "1T" || item.periodo_contrastado === "2T" ? item.periodo_contrastado : null;
}

/**
 * Prioridad: corrección local de sesión > período contrastado (dato verificado) > período por reloj.
 * Una referencia 45+ sin contraste ni corrección local sigue devolviendo null (bloqueo hasta confirmar).
 */
export function resolvePeriod(
  item: Pick<WyscoutIndexItem, "ref_key" | "tiempo_mmss" | "periodo_contrastado">,
  overrides: Record<string, MatchPeriod>,
): MatchPeriod | null {
  const ov = overrides[item.ref_key];
  if (ov === "1T" || ov === "2T") return ov;
  const contrasted = getContrastedPeriod(item);
  if (contrasted) return contrasted;
  return getDefaultPeriod(item.tiempo_mmss);
}

export function computeTargetVideoSec(refMatchSec: number, cal: PeriodCalibration): number {
  return cal.anchorVideoSec + (refMatchSec - cal.anchorMatchSec);
}

export type JumpValidation =
  | { ok: true; targetSec: number; prepSec: number; plus3Sec: number; duration: number }
  | { ok: false; reason: "no_period" | "no_video" | "no_calibration" | "no_metadata" | "out_of_range"; targetSec?: number; duration?: number };

export function validateJumpTarget(params: {
  period: MatchPeriod | null;
  hasVideo: boolean;
  calibration: PeriodCalibration | undefined;
  refMatchSec: number | null;
  duration: number;
}): JumpValidation {
  if (!params.period) return { ok: false, reason: "no_period" };
  if (!params.hasVideo) return { ok: false, reason: "no_video" };
  if (!params.calibration || params.refMatchSec === null) return { ok: false, reason: "no_calibration" };
  if (!Number.isFinite(params.duration) || params.duration <= 0) return { ok: false, reason: "no_metadata" };
  const targetSec = computeTargetVideoSec(params.refMatchSec, params.calibration);
  if (targetSec < 0 || targetSec > params.duration) {
    return { ok: false, reason: "out_of_range", targetSec, duration: params.duration };
  }
  return {
    ok: true,
    targetSec,
    prepSec: Math.max(0, targetSec - 10),
    plus3Sec: Math.min(params.duration, targetSec + 3),
    duration: params.duration,
  };
}

export function emptySessionSyncState(): SessionSyncState {
  return { calibrations: {}, periodOverrides: {} };
}

/**
 * Persists ONLY numeric calibration offsets & 1T/2T overrides in sessionStorage.
 * NEVER stores files, file names, paths, sizes, or object URLs.
 */
export function loadSessionSyncState(): SessionSyncState {
  if (typeof window === "undefined") return emptySessionSyncState();
  try {
    const raw = window.sessionStorage.getItem(SESSION_KEY);
    if (!raw) return emptySessionSyncState();
    const parsed = JSON.parse(raw) as Partial<SessionSyncState>;
    return {
      calibrations: parsed && typeof parsed.calibrations === "object" && parsed.calibrations ? parsed.calibrations : {},
      periodOverrides:
        parsed && typeof parsed.periodOverrides === "object" && parsed.periodOverrides ? parsed.periodOverrides : {},
    };
  } catch {
    return emptySessionSyncState();
  }
}

export function saveSessionSyncState(state: SessionSyncState): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(SESSION_KEY, JSON.stringify(state));
  } catch {
    // Ignore quota/privacy mode errors cleanly
  }
}

/** Etiqueta visible del partido: título oficial verificado si existe; la clave de proveedor no cambia. */
export function displayMatchLabel(item: Pick<WyscoutIndexItem, "partido_marcador" | "partido_metadata">): string {
  return item.partido_metadata?.titulo_oficial || item.partido_marcador;
}

/** Marcador visible: oficial verificado si existe; si no, el del proveedor. */
export function displayMatchScore(item: Pick<WyscoutIndexItem, "resultado" | "partido_metadata">): string {
  return item.partido_metadata?.marcador_oficial || item.resultado;
}

export function hasScoreDiscrepancy(item: Pick<WyscoutIndexItem, "resultado" | "partido_metadata">): boolean {
  const official = item.partido_metadata?.marcador_oficial;
  return Boolean(official && official !== item.resultado);
}
