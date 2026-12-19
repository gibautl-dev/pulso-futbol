"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { WyscoutIndexItem } from "@/lib/pelota-parada/wyscout-index";
import {
  displayMatchLabel,
  displayMatchScore,
  formatSecToMmSs,
  getMatchKey,
  hasScoreDiscrepancy,
  getContrastedPeriod,
  isAmbiguous45Plus,
  parseMmSsStrict,
  resolvePeriod,
  validateJumpTarget,
  type MatchPeriod,
  type PeriodCalibration,
} from "@/lib/pelota-parada/wyscout-local-sync";

export interface MatchMediaLinks {
  mode: "full" | "split";
  fullUrl: string | null;
  t1Url: string | null;
  t2Url: string | null;
}

export function emptyMatchMediaLinks(): MatchMediaLinks {
  return { mode: "full", fullUrl: null, t1Url: null, t2Url: null };
}

export function hasAnyMediaLinked(links: MatchMediaLinks | undefined): boolean {
  if (!links) return false;
  return Boolean(links.fullUrl || links.t1Url || links.t2Url);
}

export function getActiveUrlForPeriod(links: MatchMediaLinks | undefined, period: MatchPeriod | null): string | null {
  if (!links) return null;
  if (links.mode === "full") return links.fullUrl;
  if (period === "1T") return links.t1Url;
  if (period === "2T") return links.t2Url;
  return links.t1Url ?? links.t2Url;
}

const BTN_CLS =
  "rounded-md border border-[#2f2f3d] bg-[#15151c] hover:border-[#c8ff3e66] hover:text-[#ffffff] disabled:opacity-40 disabled:cursor-not-allowed px-2.5 py-1.5 text-[11.5px] font-medium text-[#e4e4ec] transition-colors cursor-pointer";
const INPUT_CLS =
  "bg-[#0e0e12] border border-[#2a2a35] rounded-md px-2.5 py-1.5 text-[12px] text-[#ededf2] focus:outline-none focus:border-[#c8ff3e88]";

function flipPhase(fase: "A favor" | "En contra"): "A favor" | "En contra" {
  return fase === "A favor" ? "En contra" : "A favor";
}

export function SpWyscoutLocalViewer({
  activeItem,
  sameMatchItems,
  perspectiveTeam,
  links,
  matchCalibrations,
  periodOverrides,
  onSelectFile,
  onSwitchMode,
  onUnlinkSlot,
  onSaveCalibration,
  onClearCalibration,
  onSetPeriodOverride,
  onSelectItem,
  onCloseAndRelease,
}: {
  activeItem: WyscoutIndexItem;
  sameMatchItems: WyscoutIndexItem[];
  perspectiveTeam?: string;
  links: MatchMediaLinks;
  matchCalibrations: Partial<Record<MatchPeriod, PeriodCalibration>>;
  periodOverrides: Record<string, MatchPeriod>;
  onSelectFile: (matchKey: string, slot: "full" | "1T" | "2T", file: File) => void;
  onSwitchMode: (matchKey: string, mode: "full" | "split") => void;
  onUnlinkSlot: (matchKey: string, slot: "full" | "1T" | "2T" | "all") => void;
  onSaveCalibration: (matchKey: string, period: MatchPeriod, cal: PeriodCalibration) => void;
  onClearCalibration: (matchKey: string, period: MatchPeriod) => void;
  onSetPeriodOverride: (refKey: string, period: MatchPeriod) => void;
  onSelectItem: (item: WyscoutIndexItem) => void;
  onCloseAndRelease: (matchKey: string) => void;
}) {
  const matchKey = getMatchKey(activeItem);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const fullInputRef = useRef<HTMLInputElement | null>(null);
  const t1InputRef = useRef<HTMLInputElement | null>(null);
  const t2InputRef = useRef<HTMLInputElement | null>(null);

  const [isPlaying, setIsPlaying] = useState(false);
  const [duration, setDuration] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);
  const [slowRate, setSlowRate] = useState(false);
  const [knownInput, setKnownInput] = useState(activeItem.tiempo_mmss);
  const [knownError, setKnownError] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const ambiguous45 = isAmbiguous45Plus(activeItem.tiempo_mmss);
  const contrastedPeriod = getContrastedPeriod(activeItem);
  const localOverride = periodOverrides[activeItem.ref_key];
  const hasLocalOverride = localOverride === "1T" || localOverride === "2T";
  const resolvedPeriod = resolvePeriod(activeItem, periodOverrides);
  const activeUrl = getActiveUrlForPeriod(links, resolvedPeriod);
  const activeCal = resolvedPeriod ? matchCalibrations[resolvedPeriod] : undefined;
  const refMatchSec = parseMmSsStrict(activeItem.tiempo_mmss);

  const jumpCheck = useMemo(
    () =>
      validateJumpTarget({
        period: resolvedPeriod,
        hasVideo: Boolean(activeUrl),
        calibration: activeCal,
        refMatchSec,
        duration,
      }),
    [resolvedPeriod, activeUrl, activeCal, refMatchSec, duration],
  );

  // Sync known-point input when switching active reference
  useEffect(() => {
    setKnownInput(activeItem.tiempo_mmss);
    setKnownError(null);
  }, [activeItem.ref_key, activeItem.tiempo_mmss]);

  // Reset metadata state when object URL changes
  useEffect(() => {
    setDuration(0);
    setCurrentTime(0);
    setIsPlaying(false);
    setStatusMsg(null);
  }, [activeUrl]);

  // Keep playbackRate synced
  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.playbackRate = slowRate ? 0.5 : 1;
    }
  }, [slowRate, activeUrl]);

  const currentIdxInMatch = useMemo(
    () => sameMatchItems.findIndex((x) => x.ref_key === activeItem.ref_key),
    [sameMatchItems, activeItem.ref_key],
  );
  const nextSameMatchItem =
    currentIdxInMatch >= 0 && currentIdxInMatch + 1 < sameMatchItems.length
      ? sameMatchItems[currentIdxInMatch + 1]
      : null;

  const inverted = Boolean(perspectiveTeam && perspectiveTeam !== activeItem.seleccion_referencia);
  const shownTeam = inverted && perspectiveTeam ? perspectiveTeam : activeItem.seleccion_referencia;
  const shownRival = inverted ? activeItem.seleccion_referencia : activeItem.rival;
  const shownFase = inverted ? flipPhase(activeItem.fase) : activeItem.fase;

  function seekTo(sec: number, label: string) {
    const v = videoRef.current;
    if (!v || !jumpCheck.ok) return;
    const clamped = Math.max(0, Math.min(v.duration || duration, sec));
    v.currentTime = clamped;
    setCurrentTime(clamped);
    setStatusMsg(`${label} · video ${formatSecToMmSs(clamped)}`);
  }

  function handlePauseForCal() {
    if (videoRef.current && !videoRef.current.paused) {
      videoRef.current.pause();
      setIsPlaying(false);
    }
  }

  function calibrateStart(period: MatchPeriod) {
    const v = videoRef.current;
    if (!v || !v.paused) return;
    const anchorMatchSec = period === "1T" ? 0 : 45 * 60;
    const anchorVideoSec = Number.isFinite(v.currentTime) ? v.currentTime : 0;
    onSaveCalibration(matchKey, period, {
      anchorVideoSec,
      anchorMatchSec,
      mode: "start",
      updatedAt: Date.now(),
    });
    setStatusMsg(
      `Calibrado ${period}: inicio (${period === "1T" ? "00:00" : "45:00"}) en ${formatSecToMmSs(anchorVideoSec)} del video.`,
    );
  }

  function calibrateKnown(period: MatchPeriod) {
    const v = videoRef.current;
    if (!v || !v.paused) return;
    const parsed = parseMmSsStrict(knownInput);
    if (parsed === null) {
      setKnownError("Ingresá un tiempo válido en formato mm:ss (ej. 06:25 o 52:49).");
      return;
    }
    setKnownError(null);
    const anchorVideoSec = Number.isFinite(v.currentTime) ? v.currentTime : 0;
    onSaveCalibration(matchKey, period, {
      anchorVideoSec,
      anchorMatchSec: parsed,
      mode: "known",
      updatedAt: Date.now(),
    });
    setStatusMsg(`Calibrado ${period}: ${knownInput.trim()} en ${formatSecToMmSs(anchorVideoSec)} del video.`);
  }

  function handleNextInMatch() {
    if (!nextSameMatchItem) return;
    // Double-check strict match isolation
    if (getMatchKey(nextSameMatchItem) !== matchKey) return;
    onSelectItem(nextSameMatchItem);

    const nextPeriod = resolvePeriod(nextSameMatchItem, periodOverrides);
    const nextUrl = getActiveUrlForPeriod(links, nextPeriod);
    const nextCal = nextPeriod ? matchCalibrations[nextPeriod] : undefined;
    const nextMatchSec = parseMmSsStrict(nextSameMatchItem.tiempo_mmss);
    if (nextUrl && nextUrl === activeUrl && videoRef.current && nextCal && nextMatchSec !== null) {
      const check = validateJumpTarget({
        period: nextPeriod,
        hasVideo: true,
        calibration: nextCal,
        refMatchSec: nextMatchSec,
        duration: videoRef.current.duration || duration,
      });
      if (check.ok) {
        videoRef.current.currentTime = check.prepSec;
        setCurrentTime(check.prepSec);
        setStatusMsg(`Siguiente (${nextSameMatchItem.tiempo_mmss}) · preparación −10 s en ${formatSecToMmSs(check.prepSec)}`);
      }
    }
  }

  function handleFileChange(slot: "full" | "1T" | "2T", files: FileList | null) {
    const file = files?.[0];
    if (!file) return;
    onSelectFile(matchKey, slot, file);
    // Clear input value so re-selecting works and no path lingers in DOM
    if (slot === "full" && fullInputRef.current) fullInputRef.current.value = "";
    if (slot === "1T" && t1InputRef.current) t1InputRef.current.value = "";
    if (slot === "2T" && t2InputRef.current) t2InputRef.current.value = "";
  }

  const canCalibrateNow = Boolean(activeUrl) && Boolean(resolvedPeriod) && !isPlaying && duration > 0;

  return (
    <div
      className="rounded-xl border border-[#c8ff3e55] bg-[#0b0b10] p-3.5 sm:p-4 flex flex-col gap-3 max-w-full overflow-x-hidden"
      data-testid="wyscout-local-viewer"
      data-match-key={matchKey}
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <div className="flex flex-col gap-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-[13px] font-bold text-[#ffffff]">Visor local opcional (solo en memoria)</span>
            <span className="st">Sin MP4 exportados · archivo local del staff</span>
          </div>
          <div className="text-[12px] text-[#ededf2] flex items-center gap-2 flex-wrap" data-testid="lv-active-ref">
            <span className="font-mono font-bold text-[#c8ff3e]">{activeItem.tiempo_mmss}</span>
            <span>{shownTeam} vs {shownRival}</span>
            <span className="font-mono text-[11px] px-1.5 py-0.5 rounded bg-[#181822] border border-[#2b2b38]" data-testid="lv-score">
              {displayMatchScore(activeItem)}
              {hasScoreDiscrepancy(activeItem) ? " oficial" : ""}
            </span>
            {hasScoreDiscrepancy(activeItem) && (
              <span className="text-[10.5px] px-1.5 py-0.5 rounded border border-[#ffc46b55] bg-[#ffc46b12] text-[#ffc46b]" data-testid="lv-score-discrepancy">
                {activeItem.partido_metadata?.marcador_proveedor ?? activeItem.resultado} en proveedor / Wyscout
              </span>
            )}
            <span className="text-[11px] px-1.5 py-0.5 rounded bg-[#7c6bff24] text-[#c9c3ff]">{shownFase}</span>
            <span className="text-[11px] text-[#B8B8C6]">{activeItem.tipo}</span>
            <span className="text-[11px] text-[#8A8A98]">({activeItem.fecha_proveedor})</span>
          </div>
          <p className="text-[11px] text-[#8A8A98]">
            Partido aislado: <b className="text-[#ededf2]" data-testid="lv-match-label">{displayMatchLabel(activeItem)}</b>
            {hasScoreDiscrepancy(activeItem) ? ` (registro proveedor: ${activeItem.partido_marcador})` : ""}. El archivo elegido en tu dispositivo se lee solo con{" "}
            <span className="font-mono">URL.createObjectURL</span> en memoria, sin subir ni registrar archivos, nombres ni rutas.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap shrink-0">
          {hasAnyMediaLinked(links) && (
            <button
              type="button"
              data-testid="lv-unlink-all"
              onClick={() => onUnlinkSlot(matchKey, "all")}
              className={BTN_CLS + " border-[#ff6b6b55] text-[#ff9b9b]"}
            >
              Desvincular
            </button>
          )}
          <button
            type="button"
            data-testid="lv-close-release"
            onClick={() => onCloseAndRelease(matchKey)}
            className={BTN_CLS}
          >
            Cerrar y liberar ✕
          </button>
        </div>
      </div>

      {/* Period confirmation / 45+ override */}
      <div
        className={
          "rounded-lg border px-3 py-2 flex items-center justify-between gap-2 flex-wrap text-[11.5px] " +
          (ambiguous45 && !resolvedPeriod
            ? "border-[#ffc46b77] bg-[#ffc46b14] text-[#ffc46b]"
            : "border-[#262635] bg-[#111118] text-[#C4C4CF]")
        }
        data-testid="lv-period-bar"
      >
        <div className="flex items-center gap-2 flex-wrap">
          <span className="font-semibold text-[#ededf2]">Período de la jugada ({activeItem.tiempo_mmss}):</span>
          {contrastedPeriod ? (
            <span className="flex items-center gap-1.5 flex-wrap" data-testid="lv-contrasted-period">
              <span className="text-[10.5px] font-semibold px-1.5 py-0.5 rounded border border-[#c8ff3e66] bg-[#c8ff3e14] text-[#c8ff3e]">
                {contrastedPeriod} contrastado
              </span>
              <span>
                Período en uso: <b className="text-[#c8ff3e]" data-testid="lv-resolved-period">{resolvedPeriod}</b>
                {hasLocalOverride && resolvedPeriod !== contrastedPeriod
                  ? " (corrección local en esta sesión)"
                  : ""}
              </span>
              <span className="text-[#9A9AA8]">· Corregir localmente (1T / 2T), solo en esta sesión:</span>
            </span>
          ) : ambiguous45 && !resolvedPeriod ? (
            <span data-testid="lv-45plus-warning">
              45+ (revisar 1T/2T) — No se asume 2T automáticamente; elegí si corresponde a 1T (45+) o 2T.
            </span>
          ) : (
            <span>
              Asignado a <b className="text-[#c8ff3e]" data-testid="lv-resolved-period">{resolvedPeriod}</b>
              {ambiguous45 ? " (confirmado en 45+)" : ""}
            </span>
          )}
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            data-testid="lv-set-period-1T"
            onClick={() => onSetPeriodOverride(activeItem.ref_key, "1T")}
            className={
              BTN_CLS +
              (resolvedPeriod === "1T" ? " !border-[#c8ff3e] !text-[#c8ff3e] !bg-[#c8ff3e14]" : "")
            }
          >
            {(ambiguous45 || contrastedPeriod) ? "1T (45+)" : "1T"}
          </button>
          <button
            type="button"
            data-testid="lv-set-period-2T"
            onClick={() => onSetPeriodOverride(activeItem.ref_key, "2T")}
            className={
              BTN_CLS +
              (resolvedPeriod === "2T" ? " !border-[#c8ff3e] !text-[#c8ff3e] !bg-[#c8ff3e14]" : "")
            }
          >
            2T
          </button>
        </div>
      </div>

      {/* Mode selector & local file inputs (NO file name displayed or stored) */}
      <div className="rounded-lg border border-[#242433] bg-[#111118] p-3 flex flex-col gap-2.5">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-1.5 flex-wrap">
            <button
              type="button"
              data-testid="lv-mode-full"
              onClick={() => onSwitchMode(matchKey, "full")}
              className={
                BTN_CLS +
                (links.mode === "full" ? " !border-[#c8ff3e] !text-[#c8ff3e] !bg-[#c8ff3e14]" : "")
              }
            >
              Partido completo
            </button>
            <button
              type="button"
              data-testid="lv-mode-split"
              onClick={() => onSwitchMode(matchKey, "split")}
              className={
                BTN_CLS +
                (links.mode === "split" ? " !border-[#c8ff3e] !text-[#c8ff3e] !bg-[#c8ff3e14]" : "")
              }
            >
              Archivos por tiempo (1T / 2T)
            </button>
          </div>
          <span className="text-[11px] text-[#8A8A98]">Solo memoria local · 0 subidas</span>
        </div>

        {links.mode === "full" ? (
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2 flex-wrap">
              <input
                ref={fullInputRef}
                type="file"
                accept="video/*"
                data-testid="lv-file-full"
                onChange={(e) => handleFileChange("full", e.target.files)}
                className="text-[11.5px] text-[#B8B8C6] file:mr-2 file:rounded-md file:border file:border-[#2f2f3d] file:bg-[#181822] file:px-2.5 file:py-1 file:text-[11.5px] file:text-[#ededf2] file:cursor-pointer w-full max-w-full min-w-0"
              />
              {links.fullUrl && (
                <span className="text-[11px] text-[#c8ff3e]" data-testid="lv-linked-status">
                  Video local vinculado en memoria · partido completo
                </span>
              )}
            </div>
            {links.fullUrl && (
              <button
                type="button"
                data-testid="lv-unlink-full"
                onClick={() => onUnlinkSlot(matchKey, "full")}
                className={BTN_CLS}
              >
                Desvincular archivo
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            <div className="rounded-md border border-[#232330] bg-[#0d0d13] p-2.5 flex flex-col gap-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11.5px] font-semibold text-[#ededf2]">Primer tiempo (1T)</span>
                {links.t1Url && (
                  <button
                    type="button"
                    data-testid="lv-unlink-1T"
                    onClick={() => onUnlinkSlot(matchKey, "1T")}
                    className="text-[11px] text-[#ff9b9b] hover:underline cursor-pointer"
                  >
                    Desvincular 1T
                  </button>
                )}
              </div>
              <input
                ref={t1InputRef}
                type="file"
                accept="video/*"
                data-testid="lv-file-1T"
                onChange={(e) => handleFileChange("1T", e.target.files)}
                className="text-[11px] text-[#B8B8C6] file:mr-2 file:rounded-md file:border file:border-[#2f2f3d] file:bg-[#181822] file:px-2 file:py-1 file:text-[11px] file:text-[#ededf2] file:cursor-pointer w-full max-w-full min-w-0"
              />
              {links.t1Url && (
                <span className="text-[11px] text-[#c8ff3e]" data-testid="lv-linked-1T">
                  Video local vinculado en memoria · 1T
                </span>
              )}
            </div>

            <div className="rounded-md border border-[#232330] bg-[#0d0d13] p-2.5 flex flex-col gap-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11.5px] font-semibold text-[#ededf2]">Segundo tiempo (2T)</span>
                {links.t2Url && (
                  <button
                    type="button"
                    data-testid="lv-unlink-2T"
                    onClick={() => onUnlinkSlot(matchKey, "2T")}
                    className="text-[11px] text-[#ff9b9b] hover:underline cursor-pointer"
                  >
                    Desvincular 2T
                  </button>
                )}
              </div>
              <input
                ref={t2InputRef}
                type="file"
                accept="video/*"
                data-testid="lv-file-2T"
                onChange={(e) => handleFileChange("2T", e.target.files)}
                className="text-[11px] text-[#B8B8C6] file:mr-2 file:rounded-md file:border file:border-[#2f2f3d] file:bg-[#181822] file:px-2 file:py-1 file:text-[11px] file:text-[#ededf2] file:cursor-pointer w-full max-w-full min-w-0"
              />
              {links.t2Url && (
                <span className="text-[11px] text-[#c8ff3e]" data-testid="lv-linked-2T">
                  Video local vinculado en memoria · 2T
                </span>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Video element + native controls */}
      {activeUrl ? (
        <div className="flex flex-col gap-2.5">
          <div className="rounded-lg overflow-hidden border border-[#262635] bg-black">
            <video
              ref={videoRef}
              key={activeUrl}
              src={activeUrl}
              controls
              playsInline
              preload="metadata"
              data-testid="lv-video"
              className="w-full max-h-[380px] bg-black"
              onLoadedMetadata={(e) => {
                const v = e.currentTarget;
                setDuration(Number.isFinite(v.duration) ? v.duration : 0);
                v.playbackRate = slowRate ? 0.5 : 1;
              }}
              onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
              onPlay={() => setIsPlaying(true)}
              onPause={() => setIsPlaying(false)}
              onEnded={() => setIsPlaying(false)}
            />
          </div>

          {/* Calibration panel (requires paused video) */}
          <div className="rounded-lg border border-[#262635] bg-[#111118] p-3 flex flex-col gap-2" data-testid="lv-calibration-box">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="text-[12px] font-semibold text-[#ededf2]">
                Calibración en sesión · {resolvedPeriod ? `Período ${resolvedPeriod}` : "Elegí 1T o 2T arriba"}
                <span className="ml-2 font-mono text-[11px] text-[#8A8A98]">
                  Video: {formatSecToMmSs(currentTime)} / {formatSecToMmSs(duration)}
                </span>
              </div>
              {resolvedPeriod && activeCal && (
                <button
                  type="button"
                  data-testid="lv-clear-cal"
                  onClick={() => onClearCalibration(matchKey, resolvedPeriod)}
                  className="text-[11px] text-[#ff9b9b] hover:underline cursor-pointer"
                >
                  Limpiar calibración {resolvedPeriod}
                </button>
              )}
            </div>

            {activeCal && resolvedPeriod && (
              <div className="text-[11px] text-[#c8ff3e]" data-testid="lv-cal-summary">
                Sincronizado ({resolvedPeriod}): reloj {formatSecToMmSs(activeCal.anchorMatchSec)} = video{" "}
                {formatSecToMmSs(activeCal.anchorVideoSec)} (guardado solo en esta sesión).
              </div>
            )}

            {isPlaying && (
              <div className="flex items-center justify-between gap-2 flex-wrap rounded-md border border-[#ffc46b55] bg-[#ffc46b10] px-2.5 py-1.5 text-[11.5px] text-[#ffc46b]">
                <span>Pausá el video para calibrar el reloj real de juego.</span>
                <button type="button" onClick={handlePauseForCal} className={BTN_CLS}>
                  Pausar para calibrar
                </button>
              </div>
            )}

            <div className="flex items-center gap-2 flex-wrap">
              {resolvedPeriod && (
                <button
                  type="button"
                  data-testid="lv-cal-start"
                  disabled={!canCalibrateNow}
                  onClick={() => calibrateStart(resolvedPeriod)}
                  className={BTN_CLS + " border-[#c8ff3e44] text-[#c8ff3e]"}
                >
                  {resolvedPeriod === "1T" ? "Fijar inicio 1T (00:00)" : "Fijar inicio 2T (45:00)"}
                </button>
              )}

              <div className="flex items-center gap-1.5 flex-wrap">
                <input
                  type="text"
                  value={knownInput}
                  onChange={(e) => setKnownInput(e.target.value)}
                  placeholder="mm:ss"
                  aria-label="Punto conocido mm:ss"
                  data-testid="lv-known-input"
                  className={INPUT_CLS + " w-[88px] font-mono"}
                />
                <button
                  type="button"
                  data-testid="lv-cal-known"
                  disabled={!canCalibrateNow || !resolvedPeriod}
                  onClick={() => resolvedPeriod && calibrateKnown(resolvedPeriod)}
                  className={BTN_CLS}
                >
                  Fijar punto conocido
                </button>
              </div>
            </div>
            {knownError && <div className="text-[11px] text-[#ff9b9b]">{knownError}</div>}
          </div>

          {/* Guardrails + Jump controls */}
          <div className="rounded-lg border border-[#262635] bg-[#111118] p-3 flex flex-col gap-2">
            {!jumpCheck.ok && (
              <div
                className="rounded-md border border-[#ffc46b55] bg-[#ffc46b10] px-2.5 py-2 text-[11.5px] text-[#ffc46b]"
                data-testid="lv-jump-guard"
              >
                {jumpCheck.reason === "no_period" &&
                  "Esta jugada está en 45+ (45:00–49:xx). Confirmá 1T (45+) o 2T arriba antes de saltar."}
                {jumpCheck.reason === "no_calibration" &&
                  `Sin sincronizar: calibrá el período ${resolvedPeriod} con el video pausado antes de saltar.`}
                {jumpCheck.reason === "no_metadata" && "Esperando metadata de duración del video local..."}
                {jumpCheck.reason === "out_of_range" &&
                  `Fuera de duración: el salto calculado (${formatSecToMmSs(jumpCheck.targetSec ?? 0)}) queda fuera del archivo local (00:00 – ${formatSecToMmSs(jumpCheck.duration ?? 0)}).`}
              </div>
            )}

            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                data-testid="lv-jump-prep"
                disabled={!jumpCheck.ok}
                onClick={() => jumpCheck.ok && seekTo(jumpCheck.prepSec, "Preparación −10 s")}
                className={BTN_CLS + " border-[#c8ff3e55] text-[#c8ff3e]"}
              >
                Preparación (−10 s)
              </button>
              <button
                type="button"
                data-testid="lv-jump-ref"
                disabled={!jumpCheck.ok}
                onClick={() => jumpCheck.ok && seekTo(jumpCheck.targetSec, `Referencia ${activeItem.tiempo_mmss}`)}
                className={BTN_CLS}
              >
                Referencia ({activeItem.tiempo_mmss})
              </button>
              <button
                type="button"
                data-testid="lv-jump-plus3"
                disabled={!jumpCheck.ok}
                onClick={() => jumpCheck.ok && seekTo(jumpCheck.plus3Sec, "+3 s")}
                className={BTN_CLS}
              >
                +3 s
              </button>
              <button
                type="button"
                data-testid="lv-rate-toggle"
                onClick={() => setSlowRate((s) => !s)}
                className={BTN_CLS + (slowRate ? " !border-[#c8ff3e] !text-[#c8ff3e] !bg-[#c8ff3e14]" : "")}
              >
                Velocidad {slowRate ? "0,5× ✓" : "0,5×"}
              </button>
              <button
                type="button"
                data-testid="lv-next-same-match"
                disabled={!nextSameMatchItem}
                onClick={handleNextInMatch}
                title={
                  nextSameMatchItem
                    ? `Siguiente en este partido: ${nextSameMatchItem.tiempo_mmss}`
                    : "Última referencia de este partido"
                }
                className={BTN_CLS}
              >
                Siguiente {nextSameMatchItem ? `(${nextSameMatchItem.tiempo_mmss}) →` : "(fin del partido)"}
              </button>
            </div>

            {statusMsg && (
              <div className="text-[11px] text-[#B8B8C6]" data-testid="lv-status-msg">
                {statusMsg}
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="rounded-lg border border-dashed border-[#2b2b3a] bg-[#0e0e14] p-4 text-[12px] text-[#8A8A98]" data-testid="lv-no-video-msg">
          Elegí un archivo de video local autorizado de <b className="text-[#ededf2]">{displayMatchLabel(activeItem)}</b>{" "}
          {links.mode === "split" && resolvedPeriod ? `para ${resolvedPeriod}` : ""} para calibrar y saltar a las jugadas de este partido. Los saltos permanecen bloqueados hasta vincular y calibrar.
        </div>
      )}
    </div>
  );
}
