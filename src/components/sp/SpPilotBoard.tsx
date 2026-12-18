"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  resolveTacticalSeries,
  getEventPhaseForReference,
  type PilotSeriesRow,
  getEventPhaseTimestamps,
  getReferenceLabel,
  listAllTeamsFromEvents,
  pilotClipUrl,
  pilotThumbUrl,
  type ClipPhaseKey,
  type PilotEvent,
  type PilotMatch,
  type PilotPhase,
  type PilotStatus,
} from "@/lib/pelota-parada/piloto-domain";

const STATUS_LABELS: Record<PilotStatus, string> = {
  pendiente: "Pendiente",
  validada: "Validada",
  corregir: "Corregir",
  descartar: "Descartar",
};

const STATUS_STYLES: Record<PilotStatus, string> = {
  pendiente: "border-[#3a3a48] bg-[#1a1a22] text-[#C4C4CF]",
  validada: "border-[#c8ff3e66] bg-[#c8ff3e18] text-[#c8ff3e]",
  corregir: "border-[#ffc46b66] bg-[#ffc46b18] text-[#ffc46b]",
  descartar: "border-[#ff6b8b66] bg-[#ff6b8b18] text-[#ff8aa3]",
};

const INPUT_CLS =
  "bg-[#0e0e12] border border-[#2a2a35] rounded-md px-2.5 py-1.5 text-[12.5px] text-[#ededf2] w-full focus:outline-none focus:border-[#c8ff3e88]";

const BTN_CLS =
  "rounded-md border border-[#2f2f3d] bg-[#15151c] hover:border-[#c8ff3e66] hover:text-[#ffffff] px-3 py-1.5 text-[12px] font-medium text-[#e4e4ec] transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed";

function fmtSec(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(m).padStart(2, "0")}:${String(rem).padStart(2, "0")}`;
}

export function SpPilotBoard({
  initialMatches,
  initialEvents,
  initialSeriesRows = [],
  backend,
  initialPlay,
  initialPhase = "exec",
  initialRef = "",
  initialSeries = "",
}: {
  initialMatches: PilotMatch[];
  initialEvents: PilotEvent[];
  initialSeriesRows?: PilotSeriesRow[];
  backend: "local" | "supabase";
  initialPlay?: string;
  initialPhase?: ClipPhaseKey;
  initialRef?: string;
  initialSeries?: string;
}) {
  const [matches] = useState<PilotMatch[]>(initialMatches);
  const [events, setEvents] = useState<PilotEvent[]>(initialEvents);

  // Filtros
  const [partido, setPartido] = useState<string>("");
  const [equipo, setEquipo] = useState<string>("");
  const [referenceTeam, setReferenceTeam] = useState<string>(initialRef);
  const [fase, setFase] = useState<"" | PilotPhase>("");
  const [tipo, setTipo] = useState<string>("");
  const [periodo, setPeriodo] = useState<string>("");

  // Series tácticas (oficiales de series.json / sp_pilot_series, con pregunta y orden exacto)
  const tacticalSeries = useMemo(() => resolveTacticalSeries(events, initialSeriesRows), [events, initialSeriesRows]);
  const [activeSeriesId, setActiveSeriesId] = useState<string>(() => {
    if (initialSeries && resolveTacticalSeries(initialEvents, initialSeriesRows).some((s) => s.id === initialSeries)) {
      return initialSeries;
    }
    return "";
  });

  // Selección y video
  const [selectedCode, setSelectedCode] = useState<string>(() => {
    if (initialPlay && initialEvents.some((e) => e.event_code === initialPlay)) return initialPlay;
    if (initialSeries) {
      const s = resolveTacticalSeries(initialEvents, initialSeriesRows).find((x) => x.id === initialSeries);
      if (s?.events[0]) return s.events[0].event_code;
    }
    return initialEvents[0]?.event_code ?? "";
  });
  const [activePhase, setActivePhase] = useState<ClipPhaseKey>(initialPhase);
  const [slowMode, setSlowMode] = useState<boolean>(false);
  const [hydrated, setHydrated] = useState<boolean>(false);
  useEffect(() => {
    setHydrated(true);
  }, []);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  // Revisión
  const initialSelected = initialEvents.find((e) => e.event_code === selectedCode) ?? initialEvents[0];
  const [draftStatus, setDraftStatus] = useState<PilotStatus>(initialSelected?.estado ?? "pendiente");
  const [draftNotes, setDraftNotes] = useState<string>(initialSelected?.notas ?? "");
  const [saving, setSaving] = useState<boolean>(false);
  const [saveMessage, setSaveMessage] = useState<string>("");
  const [saveError, setSaveError] = useState<string>("");

  const matchOptions = useMemo(() => Array.from(new Set(events.map((e) => e.partido))), [events]);
  const teamOptions = useMemo(
    () => Array.from(new Set(events.map((e) => e.equipo_ejecutante))).sort((a, b) => a.localeCompare(b, "es")),
    [events],
  );
  const referenceTeamOptions = useMemo(() => listAllTeamsFromEvents(events), [events]);
  const tipoOptions = useMemo(() => Array.from(new Set(events.map((e) => e.tipo))), [events]);

  const activeSeries = useMemo(
    () => tacticalSeries.find((s) => s.id === activeSeriesId) ?? null,
    [tacticalSeries, activeSeriesId],
  );

  const filtered = useMemo(() => {
    return events.filter((e) => {
      if (partido && e.partido !== partido) return false;
      if (equipo && e.equipo_ejecutante !== equipo) return false;
      if (tipo && e.tipo !== tipo) return false;
      if (periodo && e.periodo !== periodo) return false;
      const computedPhase = getEventPhaseForReference(e, referenceTeam);
      if (computedPhase === null) return false;
      if (fase && computedPhase !== fase) return false;
      return true;
    });
  }, [events, partido, equipo, referenceTeam, fase, tipo, periodo]);

  const selected = useMemo(() => {
    if (!filtered.length) return null;
    return filtered.find((e) => e.event_code === selectedCode) ?? filtered[0];
  }, [filtered, selectedCode]);

  useEffect(() => {
    if (selected && selected.event_code !== selectedCode) {
      setSelectedCode(selected.event_code);
    }
  }, [selected, selectedCode]);

  useEffect(() => {
    if (!selected) return;
    setDraftStatus(selected.estado);
    setDraftNotes(selected.notas);
    setSaveMessage("");
    setSaveError("");
  }, [selected?.event_code]);

  useEffect(() => {
    const v = videoRef.current;
    if (v) v.playbackRate = slowMode ? 0.5 : 1;
  }, [slowMode, selected?.event_code]);

  const seekToPhase = useCallback(
    (phaseKey: ClipPhaseKey, targetEvent?: PilotEvent | null) => {
      const ev = targetEvent ?? selected;
      const v = videoRef.current;
      setActivePhase(phaseKey);
      if (!ev || !v) return;
      const ts = getEventPhaseTimestamps(ev);
      const target = phaseKey === "prep" ? ts.prep_s : phaseKey === "resol" ? ts.resol_s : ts.exec_s;
      try {
        v.currentTime =
          Number.isFinite(v.duration) && v.duration > 0 ? Math.min(target, Math.max(0, v.duration - 0.1)) : target;
      } catch {
        /* se posiciona en onLoadedMetadata */
      }
      v.playbackRate = slowMode ? 0.5 : 1;
    },
    [selected, slowMode],
  );

  const handleLoadedMetadata = useCallback(() => {
    seekToPhase(activePhase, selected);
  }, [seekToPhase, activePhase, selected]);

  // Si el video ya cargó metadata antes de hidratar React (SSR), posicionamos igual en la fase activa.
  useEffect(() => {
    const v = videoRef.current;
    if (v && selected && v.readyState >= 1) {
      seekToPhase(activePhase, selected);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected?.event_code]);

  const handleBack3s = useCallback(() => {
    const v = videoRef.current;
    if (!v) return;
    v.currentTime = Math.max(0, v.currentTime - 3);
  }, []);

  const handleToggleSlow = useCallback(() => {
    setSlowMode((prev) => {
      const next = !prev;
      if (videoRef.current) videoRef.current.playbackRate = next ? 0.5 : 1;
      return next;
    });
  }, []);

  const handleNext = useCallback(() => {
    if (!filtered.length || !selected) return;
    const idx = filtered.findIndex((e) => e.event_code === selected.event_code);
    const nextIdx = (idx + 1) % filtered.length;
    setSelectedCode(filtered[nextIdx].event_code);
  }, [filtered, selected]);

  const resetFilters = useCallback(() => {
    setPartido("");
    setEquipo("");
    setReferenceTeam("");
    setFase("");
    setTipo("");
    setPeriodo("");
  }, []);

  const openSeries = useCallback(
    (seriesId: string) => {
      if (activeSeriesId === seriesId) {
        setActiveSeriesId("");
        return;
      }
      const s = tacticalSeries.find((x) => x.id === seriesId);
      setActiveSeriesId(seriesId);
      if (s?.events[0]) {
        resetFilters();
        if (s.defaultReferenceTeam) setReferenceTeam(s.defaultReferenceTeam);
        setSelectedCode(s.events[0].event_code);
      }
    },
    [activeSeriesId, tacticalSeries, resetFilters],
  );

  const focusEventCode = useCallback(
    (code: string, keepRef?: string) => {
      resetFilters();
      if (keepRef) setReferenceTeam(keepRef);
      setSelectedCode(code);
    },
    [resetFilters],
  );

  const handleSaveReview = useCallback(async () => {
    if (!selected) return;
    setSaving(true);
    setSaveMessage("");
    setSaveError("");
    try {
      const res = await fetch("/api/pelota-parada/piloto", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          event_code: selected.event_code,
          estado: draftStatus,
          notas: draftNotes,
        }),
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(body.error ?? `Error ${res.status}`);
      }
      const data = (await res.json()) as { event: PilotEvent };
      setEvents((prev) => prev.map((e) => (e.event_code === data.event.event_code ? data.event : e)));
      setSaveMessage(`Guardado (${STATUS_LABELS[data.event.estado]})`);
    } catch (e) {
      setSaveError(e instanceof Error ? e.message : "No se pudo guardar la revisión.");
    } finally {
      setSaving(false);
    }
  }, [selected, draftStatus, draftNotes]);

  const selectedPhase = selected ? getEventPhaseForReference(selected, referenceTeam) ?? selected.fase : null;
  const selectedRefLabel = selected ? getReferenceLabel(selected, referenceTeam) : "";
  const selectedTs = selected ? getEventPhaseTimestamps(selected) : null;
  const hasDirtyReview =
    selected != null && (draftStatus !== selected.estado || draftNotes !== selected.notas);

  return (
    <div className="flex flex-col gap-4 min-w-0" data-testid="pilot-board" data-hydrated={hydrated ? "1" : "0"}>
      {/* Encabezado */}
      <div className="flex items-end justify-between gap-3 flex-wrap">
        <div>
          <h1 className="text-[21px] font-bold tracking-tight">Pelota parada · Piloto de video</h1>
          <p className="text-[11.5px] text-[#8A8A98] mt-1">
            {matches.length} partidos importados · Preparación, Ejecución (−2 s) y Resolución · revisión del cuerpo técnico
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <span className="st lime">Entorno privado · {backend === "local" ? "storage local" : "Supabase privado"}</span>
          <a
            href="/api/pelota-parada/piloto/export"
            download="pulso-pelota-parada-revision.json"
            data-testid="pilot-export"
            className={BTN_CLS + " border-[#c8ff3e55] text-[#c8ff3e]"}
          >
            Exportar JSON
          </a>
        </div>
      </div>

      {/* Aviso de rigor */}
      <div
        className="rounded-lg border border-[#ffc46b55] bg-[#ffc46b10] text-[#ffc46b] px-3.5 py-2.5 text-[11.5px] leading-relaxed"
        data-testid="pilot-disclaimer"
      >
        <b>Muestra visual pendiente de validación técnica del cuerpo técnico:</b> estas {events.length} acciones
        (Argentina–Benín y Brentford–Chelsea) no representan todos los eventos del partido ni provienen de detección
        automática. <b>No calcular frecuencias del partido con estos datos.</b> Los tiempos originales corresponden al
        archivo de cada período, no al reloj del partido, y la referencia en el clip es aproximada (
        <code>referencia − inicio</code>).
      </div>

      {/* Series de comparación por problema táctico */}
      {tacticalSeries.length > 0 && (
        <div className="card p-3.5 flex flex-col gap-2.5" data-testid="pilot-comparisons">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <span className="text-[12px] font-bold text-[#ededf2]">
              Series de comparación por problema táctico
            </span>
            <span className="text-[11px] text-[#8A8A98]">
              Elegí una serie para comparar jugadas en la misma fase (Preparación / Ejecución / Resolución)
            </span>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {tacticalSeries.map((s) => {
              const on = activeSeriesId === s.id;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => openSeries(s.id)}
                  data-testid={`pilot-series-${s.id}`}
                  className={
                    BTN_CLS +
                    (on ? " border-[#c8ff3e] bg-[#c8ff3e1a] text-[#c8ff3e]" : "")
                  }
                >
                  {s.title} <span className="opacity-70">({s.eventCodes.join(" · ")})</span>
                </button>
              );
            })}
          </div>

          {activeSeries && (
            <div className="flex flex-col gap-2 pt-1.5 border-t border-[#22222c]" data-testid="pilot-series-panel">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className="text-[11.5px] text-[#C4C4CF]">
                  <b className="text-[#c8ff3e]">{activeSeries.title}:</b> {activeSeries.subtitle}
                </span>
                <span className="text-[10.5px] text-[#8A8A98]">
                  Fase activa al cambiar: <b>{activePhase === "prep" ? "Preparación" : activePhase === "resol" ? "Resolución" : "Ejecución"}</b>
                </span>
              </div>
              <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                {activeSeries.events.map((ev) => {
                  const isCurrent = selected?.event_code === ev.event_code;
                  const ph = getEventPhaseForReference(ev, referenceTeam) ?? ev.fase;
                  return (
                    <button
                      key={ev.event_code}
                      type="button"
                      onClick={() => focusEventCode(ev.event_code, activeSeries.defaultReferenceTeam)}
                      data-testid={`pilot-series-card-${ev.event_code}`}
                      className={
                        "text-left rounded-lg border overflow-hidden flex gap-2.5 p-2 transition-colors cursor-pointer " +
                        (isCurrent
                          ? "border-[#c8ff3e] bg-[#c8ff3e12]"
                          : "border-[#2a2a35] bg-[#0e0e12] hover:border-[#4a4a5c]")
                      }
                    >
                      <img
                        src={pilotThumbUrl(ev.event_code)}
                        alt={`${ev.event_code} · ${ev.titulo}`}
                        className="w-24 h-14 object-cover rounded shrink-0 bg-black"
                      />
                      <div className="min-w-0 flex flex-col gap-0.5">
                        <span className="text-[11.5px] font-bold text-[#ffffff] truncate">
                          <span className="font-mono text-[#c8ff3e] mr-1">{ev.event_code}</span>
                          {ev.titulo}
                        </span>
                        <span className="text-[10.5px] text-[#9A9AA8]">
                          {ev.periodo}T · {ev.tipo} · {ph === "ataque" ? "Ejecución" : "Defensa"}
                        </span>
                        <span className="text-[10.5px] text-[#B8B8C6] line-clamp-2">{ev.clave}</span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Filtros */}
      <div className="card p-3.5 flex flex-col gap-3">
        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-6">
          <label className="flex flex-col gap-1">
            <span className="text-[10.5px] uppercase tracking-wider text-[#8A8A98]">Equipo de referencia</span>
            <select
              aria-label="Equipo de referencia"
              data-testid="pilot-filter-ref"
              className={INPUT_CLS}
              value={referenceTeam}
              onChange={(e) => setReferenceTeam(e.target.value)}
            >
              <option value="">Por partido (foco)</option>
              {referenceTeamOptions.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </label>

          <label className="flex flex-col gap-1">
            <span className="text-[10.5px] uppercase tracking-wider text-[#8A8A98]">Ejecución / Defensa</span>
            <select
              aria-label="Ejecución o defensa"
              data-testid="pilot-filter-fase"
              className={INPUT_CLS}
              value={fase}
              onChange={(e) => setFase(e.target.value as "" | PilotPhase)}
            >
              <option value="">Ejecución y defensa</option>
              <option value="ataque">Ejecución (Ataque)</option>
              <option value="defensa">Defensa</option>
            </select>
          </label>

          <label className="flex flex-col gap-1">
            <span className="text-[10.5px] uppercase tracking-wider text-[#8A8A98]">Partido</span>
            <select
              aria-label="Partido"
              data-testid="pilot-filter-partido"
              className={INPUT_CLS}
              value={partido}
              onChange={(e) => setPartido(e.target.value)}
            >
              <option value="">Todos los partidos</option>
              {matchOptions.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </label>

          <label className="flex flex-col gap-1">
            <span className="text-[10.5px] uppercase tracking-wider text-[#8A8A98]">Equipo ejecutante</span>
            <select
              aria-label="Equipo ejecutante"
              data-testid="pilot-filter-equipo"
              className={INPUT_CLS}
              value={equipo}
              onChange={(e) => setEquipo(e.target.value)}
            >
              <option value="">Todos los ejecutantes</option>
              {teamOptions.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </label>

          <label className="flex flex-col gap-1">
            <span className="text-[10.5px] uppercase tracking-wider text-[#8A8A98]">Tipo</span>
            <select
              aria-label="Tipo de jugada"
              data-testid="pilot-filter-tipo"
              className={INPUT_CLS}
              value={tipo}
              onChange={(e) => setTipo(e.target.value)}
            >
              <option value="">Todos los tipos</option>
              {tipoOptions.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </label>

          <label className="flex flex-col gap-1">
            <span className="text-[10.5px] uppercase tracking-wider text-[#8A8A98]">Período</span>
            <select
              aria-label="Período"
              data-testid="pilot-filter-periodo"
              className={INPUT_CLS}
              value={periodo}
              onChange={(e) => setPeriodo(e.target.value)}
            >
              <option value="">1T y 2T</option>
              <option value="1">1T (Primer tiempo)</option>
              <option value="2">2T (Segundo tiempo)</option>
            </select>
          </label>
        </div>

        <div className="flex items-center justify-between gap-2 flex-wrap border-t border-[#22222c] pt-2.5">
          <div className="flex items-center gap-3 flex-wrap">
            <span className="text-[12px] font-semibold text-[#ededf2]" data-testid="pilot-count">
              {filtered.length} de {events.length} acciones
            </span>
            <span className="text-[11px] text-[#8A8A98]">
              {referenceTeam
                ? `Mostrando Ejecución y Defensa respecto de ${referenceTeam}`
                : "Referencia por defecto: Argentina (Arg–Benín) y Chelsea (Bre–Che)"}
            </span>
          </div>
          <button type="button" onClick={resetFilters} data-testid="pilot-filter-reset" className={BTN_CLS}>
            Limpiar filtros
          </button>
        </div>
      </div>

      {/* Área principal: reproductor + revisión + lista con miniaturas */}
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_360px] items-start">
        {/* Columna izquierda: video y revisión */}
        <section className="card p-4 flex flex-col gap-3.5 min-w-0">
          {selected && selectedTs ? (
            <>
              <div className="rounded-lg overflow-hidden bg-black border border-[#252530] aspect-video w-full">
                <video
                  key={selected.event_code}
                  ref={videoRef}
                  data-testid="pilot-video"
                  src={pilotClipUrl(selected.event_code)}
                  poster={pilotThumbUrl(selected.event_code)}
                  controls
                  playsInline
                  muted
                  preload="metadata"
                  onLoadedMetadata={handleLoadedMetadata}
                  className="w-full h-full object-contain bg-black"
                />
              </div>

              {/* Acceso directo a fases: Preparación / Ejecución / Resolución */}
              <div className="flex items-center gap-2 flex-wrap">
                <button
                  type="button"
                  onClick={() => seekToPhase("prep", selected)}
                  data-testid="pilot-btn-prep"
                  className={
                    BTN_CLS +
                    (activePhase === "prep" ? " border-[#9e8cff] bg-[#9e8cff22] text-[#d6ceff]" : "")
                  }
                >
                  Preparación ({fmtSec(selectedTs.prep_s)})
                </button>
                <button
                  type="button"
                  onClick={() => seekToPhase("exec", selected)}
                  data-testid="pilot-btn-jump"
                  className={
                    BTN_CLS +
                    (activePhase === "exec"
                      ? " border-[#c8ff3e] bg-[#c8ff3e22] text-[#c8ff3e]"
                      : " border-[#c8ff3e55] text-[#c8ff3e]")
                  }
                >
                  Ejecución (−2 s · {fmtSec(selectedTs.exec_s)})
                </button>
                <button
                  type="button"
                  onClick={() => seekToPhase("resol", selected)}
                  data-testid="pilot-btn-resol"
                  className={
                    BTN_CLS +
                    (activePhase === "resol" ? " border-[#ffc46b] bg-[#ffc46b22] text-[#ffc46b]" : "")
                  }
                >
                  Resolución ({fmtSec(selectedTs.resol_s)})
                </button>

                <span className="h-5 w-px bg-[#2a2a35] mx-0.5 hidden sm:inline-block" />

                <button type="button" onClick={handleBack3s} data-testid="pilot-btn-back" className={BTN_CLS}>
                  −3 s
                </button>
                <button
                  type="button"
                  onClick={handleToggleSlow}
                  data-testid="pilot-btn-slow"
                  aria-pressed={slowMode}
                  className={
                    BTN_CLS + (slowMode ? " border-[#c8ff3e] bg-[#c8ff3e22] text-[#c8ff3e]" : "")
                  }
                >
                  0,5× {slowMode ? "activo" : ""}
                </button>
                <button
                  type="button"
                  onClick={handleNext}
                  disabled={filtered.length <= 1}
                  data-testid="pilot-btn-next"
                  className={BTN_CLS + " ml-auto"}
                >
                  Siguiente →
                </button>
              </div>

              {/* Ficha de la jugada */}
              <div className="flex flex-col gap-1.5 border-t border-[#22222c] pt-3">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-[12px] font-mono font-bold px-2 py-0.5 rounded bg-[#c8ff3e18] text-[#c8ff3e] border border-[#c8ff3e44]">
                    {selected.event_code}
                  </span>
                  <h2 className="text-[16px] font-bold text-[#ffffff]" data-testid="pilot-selected-title">
                    {selected.titulo}
                  </h2>
                  <span
                    className={
                      "ml-auto text-[11px] font-semibold px-2 py-0.5 rounded border " +
                      STATUS_STYLES[selected.estado]
                    }
                    data-testid="pilot-selected-status-badge"
                  >
                    {STATUS_LABELS[selected.estado]}
                  </span>
                </div>

                <div className="flex items-center gap-2 flex-wrap text-[11.5px] text-[#C4C4CF]">
                  <span>{selected.partido}</span>
                  <span className="text-[#525263]">·</span>
                  <span>{selected.ambito === "seleccion" ? "Selecciones" : "Clubes"}</span>
                  <span className="text-[#525263]">·</span>
                  <span>{selected.periodo}T</span>
                  <span className="text-[#525263]">·</span>
                  <span>
                    Ejecuta: <b>{selected.equipo_ejecutante}</b>
                  </span>
                  <span className="text-[#525263]">·</span>
                  <span
                    data-testid="pilot-selected-phase-badge"
                    className={
                      "px-1.5 py-0.5 rounded text-[10.5px] font-semibold " +
                      (selectedPhase === "ataque"
                        ? "bg-[#7c6bff22] text-[#c9c3ff]"
                        : "bg-[#ffc46b22] text-[#ffc46b]")
                    }
                  >
                    {selectedPhase === "ataque"
                      ? `Ejecución · ${selectedRefLabel}`
                      : `Defensa · ${selectedRefLabel}`}
                  </span>
                  <span className="text-[#525263]">·</span>
                  <span>{selected.tipo}</span>
                </div>

                {selected.clave && (
                  <p className="text-[12.5px] text-[#e4e4ec] bg-[#0e0e12] border border-[#242430] rounded-md px-3 py-2 mt-1">
                    <b className="text-[#c8ff3e]">Qué mirar:</b> {selected.clave}
                  </p>
                )}

                <p className="text-[11px] text-[#8A8A98] mt-0.5">
                  Prep: <b>{fmtSec(selectedTs.prep_s)}</b> · Ejec (−2 s): <b>{fmtSec(selectedTs.exec_s)}</b> · Ref:{" "}
                  <b>{fmtSec(selected.referencia_clip_s)}</b> · Resol: <b>{fmtSec(selectedTs.resol_s)}</b> · Ventana archivo{" "}
                  {selected.periodo}T: {fmtSec(selected.inicio_s)}–{fmtSec(selected.fin_s)} ({selected.duracion_clip_s} s)
                </p>
              </div>

              {/* Panel de revisión persistida */}
              <div className="flex flex-col gap-2.5 border-t border-[#22222c] pt-3">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <label className="flex items-center gap-2 text-[12px] font-semibold text-[#ededf2]">
                    <span>Estado de revisión</span>
                    <select
                      aria-label="Estado de revisión"
                      data-testid="pilot-status"
                      className={INPUT_CLS + " !w-auto min-w-[140px]"}
                      value={draftStatus}
                      onChange={(e) => setDraftStatus(e.target.value as PilotStatus)}
                    >
                      <option value="pendiente">Pendiente</option>
                      <option value="validada">Validada</option>
                      <option value="corregir">Corregir</option>
                      <option value="descartar">Descartar</option>
                    </select>
                  </label>

                  <div className="flex items-center gap-2">
                    {saveMessage && (
                      <span className="text-[11.5px] text-[#c8ff3e]" data-testid="pilot-save-msg">
                        {saveMessage}
                      </span>
                    )}
                    {saveError && (
                      <span className="text-[11.5px] text-[#ff8aa3]" data-testid="pilot-save-err">
                        {saveError}
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={handleSaveReview}
                      disabled={saving}
                      data-testid="pilot-save"
                      className={
                        "rounded-md px-3.5 py-1.5 text-[12px] font-bold cursor-pointer transition-colors " +
                        (hasDirtyReview
                          ? "bg-[#c8ff3e] text-[#0e0e12] hover:bg-[#d8ff6b]"
                          : "bg-[#22222c] text-[#ededf2] hover:bg-[#2f2f3d]")
                      }
                    >
                      {saving ? "Guardando..." : "Guardar revisión"}
                    </button>
                  </div>
                </div>

                <textarea
                  aria-label="Notas de revisión"
                  data-testid="pilot-notes"
                  rows={3}
                  value={draftNotes}
                  onChange={(e) => setDraftNotes(e.target.value)}
                  placeholder="Observación táctica, corrección de marca/zona o ajuste de tiempo..."
                  className={INPUT_CLS + " resize-y"}
                />
              </div>
            </>
          ) : (
            <div className="py-10 text-center text-[13px] text-[#8A8A98]" data-testid="pilot-empty">
              Sin coincidencias para los filtros actuales. Probá limpiar los filtros.
            </div>
          )}
        </section>

        {/* Columna derecha: lista filtrada con miniaturas reales */}
        <aside className="card p-3 flex flex-col gap-2 max-h-[820px] overflow-y-auto" data-testid="pilot-list">
          <div className="flex items-center justify-between px-1 pb-1 border-b border-[#22222c]">
            <span className="text-[11.5px] font-bold uppercase tracking-wider text-[#8A8A98]">
              Jugadas ({filtered.length})
            </span>
            <span className="text-[10.5px] text-[#6E6E7C]">Clic para abrir en −2 s</span>
          </div>

          {filtered.length === 0 ? (
            <p className="text-[12px] text-[#8A8A98] p-2">Sin jugadas para estos filtros.</p>
          ) : (
            filtered.map((ev) => {
              const active = selected?.event_code === ev.event_code;
              const evPhase = getEventPhaseForReference(ev, referenceTeam) ?? ev.fase;
              const refLbl = getReferenceLabel(ev, referenceTeam);
              return (
                <button
                  key={ev.event_code}
                  type="button"
                  onClick={() => setSelectedCode(ev.event_code)}
                  data-testid={`pilot-item-${ev.event_code}`}
                  className={
                    "text-left rounded-lg border p-2 flex gap-2.5 items-start transition-colors cursor-pointer " +
                    (active
                      ? "border-[#c8ff3e] bg-[#c8ff3e12]"
                      : "border-[#242430] bg-[#0e0e12] hover:border-[#3e3e50]")
                  }
                >
                  <img
                    src={pilotThumbUrl(ev.event_code)}
                    alt={`${ev.event_code} · ${ev.titulo}`}
                    loading="lazy"
                    data-testid={`pilot-thumb-${ev.event_code}`}
                    className="w-20 h-12 rounded object-cover shrink-0 bg-black border border-[#242430]"
                  />
                  <div className="min-w-0 flex-1 flex flex-col gap-0.5">
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="text-[11.5px] font-bold text-[#ededf2] truncate">
                        <span className="font-mono text-[#c8ff3e] mr-1">{ev.event_code}</span>
                        {ev.titulo}
                      </span>
                      <span
                        className={
                          "text-[9.5px] px-1.5 py-0.5 rounded border shrink-0 " + STATUS_STYLES[ev.estado]
                        }
                      >
                        {STATUS_LABELS[ev.estado]}
                      </span>
                    </div>
                    <div className="text-[10.5px] text-[#9A9AA8] truncate">
                      {ev.partido} · {ev.periodo}T · {ev.tipo}
                    </div>
                    <div className="text-[10px] text-[#8A8A98] flex items-center justify-between gap-1">
                      <span className={evPhase === "ataque" ? "text-[#c9c3ff]" : "text-[#ffc46b]"}>
                        {evPhase === "ataque" ? `Ejecución (${refLbl})` : `Defensa (${refLbl})`}
                      </span>
                      <span>−2 s: {fmtSec(ev.salto_clip_s)}</span>
                    </div>
                  </div>
                </button>
              );
            })
          )}
        </aside>
      </div>
    </div>
  );
}
