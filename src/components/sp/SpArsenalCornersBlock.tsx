"use client";

import { useEffect, useMemo, useState } from "react";
import {
  ARSENAL_COMPARE_PRESETS,
  ARSENAL_CORNER_IDEAS,
  ARSENAL_IDEA_BY_ID,
  DEFENSIVE_PATTERN_OPTIONS,
  RIVAL_CONTEXT_OPTIONS,
  type ArsenalCornerId,
} from "@/lib/pelota-parada/arsenal-ideas";
import { ArsenalCornerBoard } from "./ArsenalCornerBoard";
import { SpTrainingSessionBuilder } from "./SpTrainingSessionBuilder";

export function SpArsenalCornersBlock({
  initialSavedKeys = [],
}: {
  initialSavedKeys?: ArsenalCornerId[];
}) {
  const [savedKeys, setSavedKeys] = useState<ArsenalCornerId[]>(initialSavedKeys);
  const [busyKey, setBusyKey] = useState<ArsenalCornerId | null>(null);
  const [saveError, setSaveError] = useState<string>("");

  // Comparador por pares
  const [compareLeft, setCompareLeft] = useState<ArsenalCornerId>("arsenal-mun-01");
  const [compareRight, setCompareRight] = useState<ArsenalCornerId>("arsenal-mun-02");

  // Recomendador condicional por patrón defensivo observado
  const [rivalContext, setRivalContext] = useState<string>("Brasil");
  const [patternId, setPatternId] = useState<string>(DEFENSIVE_PATTERN_OPTIONS[0].id);

  // Sincronización defensiva con la API al montar (mantiene coherencia si cambia en otra pestaña)
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await fetch("/api/pelota-parada/ideas/arsenal-saved", { cache: "no-store" });
        if (!res.ok) return;
        const data = (await res.json()) as { savedKeys?: ArsenalCornerId[] };
        if (active && Array.isArray(data.savedKeys)) {
          setSavedKeys(data.savedKeys);
        }
      } catch {
        /* mantener estado SSR */
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const savedSet = useMemo(() => new Set<ArsenalCornerId>(savedKeys), [savedKeys]);

  const activePreset = useMemo(
    () => ARSENAL_COMPARE_PRESETS.find((p) => p.left === compareLeft && p.right === compareRight) ?? null,
    [compareLeft, compareRight],
  );

  const selectedPattern = useMemo(
    () => DEFENSIVE_PATTERN_OPTIONS.find((p) => p.id === patternId) ?? DEFENSIVE_PATTERN_OPTIONS[0],
    [patternId],
  );

  const recommendedSet = useMemo(
    () => new Set<ArsenalCornerId>(selectedPattern.recommendedIds),
    [selectedPattern],
  );

  async function toggleSave(ideaKey: ArsenalCornerId) {
    if (busyKey) return;
    setBusyKey(ideaKey);
    setSaveError("");
    const currentlySaved = savedSet.has(ideaKey);
    try {
      const res = currentlySaved
        ? await fetch(`/api/pelota-parada/ideas/arsenal-saved?idea_key=${encodeURIComponent(ideaKey)}`, {
            method: "DELETE",
          })
        : await fetch("/api/pelota-parada/ideas/arsenal-saved", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ idea_key: ideaKey }),
          });
      const data = (await res.json()) as { savedKeys?: ArsenalCornerId[]; error?: string };
      if (!res.ok) {
        setSaveError(data.error ?? "No se pudo actualizar el guardado para entrenamiento.");
      } else if (Array.isArray(data.savedKeys)) {
        setSavedKeys(data.savedKeys);
      }
    } catch {
      setSaveError("Error de red al actualizar el guardado para entrenamiento.");
    } finally {
      setBusyKey(null);
    }
  }

  const leftIdea = ARSENAL_IDEA_BY_ID[compareLeft];
  const rightIdea = ARSENAL_IDEA_BY_ID[compareRight];

  return (
    <>
    <section
      id="arsenal"
      data-testid="sp-arsenal-block"
      className="card p-4 sm:p-5 flex flex-col gap-5 scroll-mt-4 border border-[#2A3F32]"
    >
      {/* Encabezado */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex flex-col gap-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="st lime">Biblioteca de clubes · Separado de Rivales</span>
            <span className="text-[11px] px-2 py-0.5 rounded-full border border-[#343444] bg-[#181822] text-[#B8B8C8]">
              4 fichas distintas · Enlaces externos oficiales
            </span>
          </div>
          <h2 className="text-[17px] sm:text-[18px] font-bold tracking-tight mt-0.5">
            Córners de Arsenal · Referencias tácticas revisadas
          </h2>
          <p className="text-[12px] text-[#9A9AA8] max-w-3xl">
            Cuatro rutinas independientes (aunque compartan video oficial de resumen). Cada enlace abre el video externo en el segundo exacto del resumen, sin descargar ni incrustar medios.
          </p>
        </div>

        <div
          data-testid="arsenal-saved-counter"
          className="px-3 py-2 rounded-lg border border-[#2E4637] bg-[#101C15] text-[12px] flex items-center gap-2 shrink-0"
        >
          <span className="inline-block w-2 h-2 rounded-full bg-[#C8FF3D]" />
          <span className="text-[#C8D8CE]">
            Guardadas para entrenamiento:{" "}
            <strong className="text-[#C8FF3D]">{savedKeys.length} de 4</strong>
          </span>
        </div>
      </div>

      {saveError && (
        <div className="rounded-lg border border-red-500/40 bg-red-950/30 px-3 py-2 text-[12px] text-red-200">
          {saveError}
        </div>
      )}

      {/* 4 fichas distintas */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {ARSENAL_CORNER_IDEAS.map((idea) => {
          const isSaved = savedSet.has(idea.id);
          const isBusy = busyKey === idea.id;
          const isRecommended = recommendedSet.has(idea.id);

          return (
            <article
              key={idea.id}
              id={idea.id}
              data-testid={`arsenal-card-${idea.id}`}
              className={`rounded-xl border p-4 flex flex-col gap-3 transition-colors ${
                isRecommended
                  ? "border-[#C8FF3D]/60 bg-[#121917]"
                  : "border-[#272734] bg-[#13131B]"
              }`}
            >
              {/* Meta superior */}
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="flex flex-col gap-0.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5 text-[10.5px]">
                    <span className="px-2 py-0.5 rounded bg-[#222230] text-[#D7D7E5] font-semibold">
                      {idea.matchLabel}
                    </span>
                    <span className="px-2 py-0.5 rounded bg-[#1A2620] text-[#B8DFC8]">
                      Esquina {idea.cornerSide}
                    </span>
                    {isRecommended && (
                      <span className="px-2 py-0.5 rounded bg-[#C8FF3D]/15 border border-[#C8FF3D]/40 text-[#C8FF3D] font-semibold">
                        Sugerida por patrón
                      </span>
                    )}
                  </div>
                  <h3 className="text-[14.5px] font-bold text-white mt-1">{idea.title}</h3>
                  <p className="text-[12.5px] text-[#E3E3EE] font-medium">{idea.actionSummary}</p>
                </div>
              </div>

              {/* Ejecutante / zona + Enlaces oficiales externos */}
              <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#A2A2B2]">
                <span>
                  <strong className="text-[#D4D4E0]">Ejecutante:</strong> {idea.taker}
                </span>
                <span className="opacity-40">·</span>
                <span>
                  <strong className="text-[#D4D4E0]">Zona:</strong> {idea.targetZone}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <a
                  href={idea.videoUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  data-testid={`arsenal-video-${idea.id}`}
                  style={{ color: "#0E150B" }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#C8FF3D] !text-[#0E150B] font-bold text-[11.5px] hover:opacity-90 transition-opacity"
                >
                  Ver video oficial · {idea.videoTimeLabel} ↗
                </a>
                <a
                  href={idea.analysisUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  data-testid={`arsenal-analysis-${idea.id}`}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#343446] bg-[#1A1A25] text-[#D8D8E6] font-semibold text-[11.5px] hover:border-[#9E8CFF] transition-colors"
                >
                  {idea.analysisLabel} ↗
                </a>
              </div>
              <p className="text-[10.5px] text-[#858596] -mt-1.5">
                {idea.sharedVideoGroup} · Tiempo del resumen ({idea.videoTimeLabel}). Enlace externo oficial, sin descargar ni incrustar.
              </p>

              {/* Pizarra táctica SVG propia */}
              <ArsenalCornerBoard routineId={idea.id} />

              {/* Bloques tácticos */}
              <div className="grid grid-cols-1 gap-2.5 text-[12px]">
                <div className="rounded-lg border border-[#242432] bg-[#171722] p-2.5">
                  <div className="text-[10.5px] font-bold uppercase tracking-wider text-[#C8FF3D] mb-1">
                    Objetivo
                  </div>
                  <p className="text-[#D7D7E3] leading-relaxed">{idea.objective}</p>
                </div>

                <div className="rounded-lg border border-[#242432] bg-[#171722] p-2.5">
                  <div className="text-[10.5px] font-bold uppercase tracking-wider text-[#F5C451] mb-1">
                    Cómo defenderla
                  </div>
                  <p className="text-[#D7D7E3] leading-relaxed">{idea.howToDefend}</p>
                </div>

                <div className="rounded-lg border border-[#243242] bg-[#121922] p-2.5">
                  <div className="text-[10.5px] font-bold uppercase tracking-wider text-[#7CC4FF] mb-1">
                    Posible adaptación a Argentina (perfiles a validar por CT)
                  </div>
                  <p className="text-[#D0DFEE] leading-relaxed mb-2">
                    {idea.argentinaAdaptation.summary}
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                    {idea.argentinaAdaptation.profiles.map((slot) => (
                      <div
                        key={slot.role}
                        className="rounded border border-[#223244] bg-[#0F151D] px-2 py-1.5 text-[11px]"
                      >
                        <div className="font-semibold text-[#9FD3FF]">{slot.role}</div>
                        <div className="text-[#C7D4E2]">{slot.profile}</div>
                      </div>
                    ))}
                  </div>
                  <div
                    data-testid={`arsenal-example-${idea.id}`}
                    className="mt-2 rounded border border-[#2D4660] bg-[#0D1622] px-2.5 py-2 text-[11px]"
                  >
                    <div className="font-semibold text-[#9FD3FF] mb-0.5">
                      Ejemplo ilustrativo hipotético para ensayar
                    </div>
                    <p className="text-[#E3EEF8] font-medium leading-snug">
                      {idea.argentinaAdaptation.illustrativeExample}
                    </p>
                    <p className="text-[10px] text-[#8FA8BF] italic mt-1">
                      {idea.argentinaAdaptation.illustrativeDisclaimer}
                    </p>
                  </div>
                  <p className="text-[10.5px] text-[#8DA3B8] italic mt-1.5">
                    {idea.argentinaAdaptation.validationNote}
                  </p>
                </div>
              </div>

              {/* Botón Guardar para entrenamiento (persistente y reversible) */}
              <div className="mt-auto pt-2 border-t border-[#232331] flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => toggleSave(idea.id)}
                  data-testid={`arsenal-save-${idea.id}`}
                  aria-pressed={isSaved}
                  className={`px-3.5 py-2 rounded-lg text-[12px] font-bold transition-colors disabled:opacity-60 ${
                    isSaved
                      ? "bg-[#1A2E20] border border-[#C8FF3D]/60 text-[#C8FF3D] hover:bg-[#233A2A]"
                      : "bg-[#222230] border border-[#38384C] text-white hover:border-[#C8FF3D]"
                  }`}
                >
                  {isBusy
                    ? "Actualizando…"
                    : isSaved
                      ? "Guardada para entrenamiento ✓ · Quitar"
                      : "Guardar para entrenamiento"}
                </button>
                <span className="text-[10.5px] text-[#8A8A98]">
                  {isSaved ? "Persistente en base privada · reversible" : "Sin duplicados al guardar"}
                </span>
              </div>
            </article>
          );
        })}
      </div>

      {/* Comparador por pares */}
      <div
        data-testid="arsenal-comparator"
        className="rounded-xl border border-[#2A2A3A] bg-[#111119] p-4 flex flex-col gap-3.5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-[14.5px] font-bold text-white">Comparador por pares</h3>
            <p className="text-[11.5px] text-[#9A9AA8]">
              Contrastá dos rutinas lado a lado (mismo partido, rutina en espejo o cualquier par libre).
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {ARSENAL_COMPARE_PRESETS.map((preset) => {
              const on = compareLeft === preset.left && compareRight === preset.right;
              return (
                <button
                  key={preset.id}
                  type="button"
                  data-testid={`arsenal-preset-${preset.id}`}
                  onClick={() => {
                    setCompareLeft(preset.left);
                    setCompareRight(preset.right);
                  }}
                  className={`chip ${on ? "on" : ""}`}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Selectores libres */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <label className="flex flex-col gap-1 text-[11px] text-[#A2A2B2]">
            <span>Ficha izquierda</span>
            <select
              data-testid="arsenal-compare-left"
              value={compareLeft}
              onChange={(e) => setCompareLeft(e.target.value as ArsenalCornerId)}
              className="rounded-lg border border-[#323244] bg-[#181823] px-2.5 py-2 text-[12px] text-white"
            >
              {ARSENAL_CORNER_IDEAS.map((i) => (
                <option key={i.id} value={i.id}>
                  {i.code} · {i.shortLabel}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-[11px] text-[#A2A2B2]">
            <span>Ficha derecha</span>
            <select
              data-testid="arsenal-compare-right"
              value={compareRight}
              onChange={(e) => setCompareRight(e.target.value as ArsenalCornerId)}
              className="rounded-lg border border-[#323244] bg-[#181823] px-2.5 py-2 text-[12px] text-white"
            >
              {ARSENAL_CORNER_IDEAS.map((i) => (
                <option key={i.id} value={i.id}>
                  {i.code} · {i.shortLabel}
                </option>
              ))}
            </select>
          </label>
        </div>

        {activePreset && (
          <div className="rounded-lg border border-[#2B3D32] bg-[#101C15] px-3 py-2 text-[11.5px] text-[#CBE2D3]">
            <strong className="text-[#C8FF3D]">Lectura del par:</strong> {activePreset.note}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[leftIdea, rightIdea].map((item, idx) => (
            <div
              key={`${item.id}-${idx}`}
              data-testid={idx === 0 ? "arsenal-compare-panel-left" : "arsenal-compare-panel-right"}
              className="rounded-lg border border-[#252534] bg-[#161620] p-3 flex flex-col gap-2.5"
            >
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className="text-[12.5px] font-bold text-white">{item.title}</span>
                <span className="text-[10.5px] px-2 py-0.5 rounded bg-[#222232] text-[#C8C8DA]">
                  {item.matchShort} · {item.videoTimeLabel}
                </span>
              </div>
              <ArsenalCornerBoard routineId={item.id} compact />
              <div className="text-[11.5px] flex flex-col gap-1.5 text-[#D2D2DF]">
                <div>
                  <strong className="text-[#9E8CFF]">Esquina y ejecutante:</strong> {item.cornerSide} · {item.taker}
                </div>
                <div>
                  <strong className="text-[#C8FF3D]">Objetivo:</strong> {item.objective}
                </div>
                <div>
                  <strong className="text-[#F5C451]">Cómo defenderla:</strong> {item.howToDefend}
                </div>
                <div>
                  <strong className="text-[#7CC4FF]">Perfiles Argentina (CT):</strong>{" "}
                  {item.argentinaAdaptation.profiles.map((p) => `${p.role}: ${p.profile}`).join(" · ")}
                </div>
                <div className="rounded border border-[#263C52] bg-[#0F1722] px-2.5 py-1.5 text-[11px]">
                  <strong className="text-[#9FD3FF]">Ejemplo ilustrativo hipotético:</strong>{" "}
                  <span className="text-[#E3EEF8]">{item.argentinaAdaptation.illustrativeExample}</span>{" "}
                  <span className="text-[#8FA8BF] italic">({item.argentinaAdaptation.illustrativeDisclaimer})</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Recomendador condicional por patrón defensivo observado */}
      <div
        data-testid="arsenal-recommender"
        className="rounded-xl border border-[#2B3746] bg-[#101620] p-4 flex flex-col gap-3.5"
      >
        <div>
          <h3 className="text-[14.5px] font-bold text-white">
            Recomendador condicional según patrón defensivo observado
          </h3>
          <p className="text-[11.5px] text-[#9CB0C4]">
            Elegí un contexto de rival y el patrón defensivo que el cuerpo técnico observa en video para ver qué rutinas de Arsenal encajan bajo ese supuesto.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <label className="flex flex-col gap-1 text-[11px] text-[#9CB0C4]">
            <span>Rival de contexto (hipótesis de trabajo)</span>
            <select
              data-testid="arsenal-rival-select"
              value={rivalContext}
              onChange={(e) => setRivalContext(e.target.value)}
              className="rounded-lg border border-[#2B3D52] bg-[#16202E] px-2.5 py-2 text-[12px] text-white"
            >
              {RIVAL_CONTEXT_OPTIONS.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </label>

          <label className="flex flex-col gap-1 text-[11px] text-[#9CB0C4]">
            <span>Patrón defensivo observado por el CT</span>
            <select
              data-testid="arsenal-pattern-select"
              value={patternId}
              onChange={(e) => setPatternId(e.target.value)}
              className="rounded-lg border border-[#2B3D52] bg-[#16202E] px-2.5 py-2 text-[12px] text-white"
            >
              {DEFENSIVE_PATTERN_OPTIONS.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div
          data-testid="arsenal-recommendation-output"
          className="rounded-lg border border-[#2E4638] bg-[#101C16] p-3.5 flex flex-col gap-2.5"
        >
          <p className="text-[12.5px] text-[#E4F2E9] leading-relaxed">
            {selectedPattern.buildConditionalExplanation(rivalContext)}
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {selectedPattern.recommendedIds.map((recId) => {
              const idea = ARSENAL_IDEA_BY_ID[recId];
              return (
                <a
                  key={recId}
                  href={`#${recId}`}
                  className="rounded-lg border border-[#2B4636] bg-[#13221A] p-2.5 hover:border-[#C8FF3D] transition-colors flex flex-col gap-1"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11.5px] font-bold text-[#C8FF3D]">{idea.title}</span>
                    <span className="text-[10px] text-[#9AB3A4]">{idea.videoTimeLabel}</span>
                  </div>
                  <p className="text-[11px] text-[#CFE0D5] leading-snug">
                    {selectedPattern.whyById[recId]}
                  </p>
                </a>
              );
            })}
          </div>

          <p
            data-testid="arsenal-conditional-disclaimer"
            className="text-[11px] text-[#98B2A3] border-t border-[#21382B] pt-2"
          >
            <strong>Aviso metodológico:</strong> esta recomendación es 100% condicional al patrón defensivo seleccionado por el cuerpo técnico. No atribuye ni afirma tendencias reales de {rivalContext} ni reemplaza la revisión de video propia.
          </p>
        </div>
      </div>
    </section>

      {/* Armador de sesión de entrenamiento (borrador local, solo lectura de guardadas) */}
      <SpTrainingSessionBuilder savedKeys={savedKeys} />
    </>
  );
}
