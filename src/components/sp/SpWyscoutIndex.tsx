"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { WyscoutIndexItem } from "@/lib/pelota-parada/wyscout-index";
import {
  emptySessionSyncState,
  getMatchKey,
  isAmbiguous45Plus,
  loadSessionSyncState,
  resolvePeriod,
  saveSessionSyncState,
  type MatchPeriod,
  type PeriodCalibration,
  type SessionSyncState,
} from "@/lib/pelota-parada/wyscout-local-sync";
import {
  emptyMatchMediaLinks,
  hasAnyMediaLinked,
  SpWyscoutLocalViewer,
  type MatchMediaLinks,
} from "./SpWyscoutLocalViewer";

const WYSCOUT_URL = "https://wyscout.hudl.com/app/?";
const CONSULT_PATH =
  "Ficha del equipo de selección mayor > Acciones > Saques de esquina o Tiros libres a favor/en contra > partido y tiempo";

const INPUT_CLS =
  "bg-[#0e0e12] border border-[#2a2a35] rounded-md px-2.5 py-1.5 text-[12px] text-[#ededf2] w-full focus:outline-none focus:border-[#c8ff3e88]";
const BTN_CLS =
  "rounded-md border border-[#2f2f3d] bg-[#15151c] hover:border-[#c8ff3e66] hover:text-[#ffffff] px-2.5 py-1.5 text-[11.5px] font-medium text-[#e4e4ec] transition-colors cursor-pointer";

function mmssToSec(t: string): number {
  const [m, s] = t.split(":").map(Number);
  if (!Number.isFinite(m) || !Number.isFinite(s)) return 0;
  return m * 60 + s;
}

function flipPhase(fase: "A favor" | "En contra"): "A favor" | "En contra" {
  return fase === "A favor" ? "En contra" : "A favor";
}

function formatRefText(item: WyscoutIndexItem, perspectiveTeam?: string): string {
  const inverted = perspectiveTeam && perspectiveTeam !== item.seleccion_referencia;
  const team = inverted ? perspectiveTeam : item.seleccion_referencia;
  const fase = inverted ? flipPhase(item.fase) : item.fase;
  const exec = item.ejecutante ? ` · Ejecutante: ${item.ejecutante}` : " · Ejecutante: No consta";
  return `${team} | ${item.fecha_proveedor} | ${item.partido_marcador} | ${item.tiempo_mmss} (hora de partido) | ${item.tipo} | ${fase}${exec} | Ruta Wyscout: ${CONSULT_PATH}`;
}

interface CornerPair {
  id: string;
  seleccion: string;
  fecha: string;
  partido: string;
  ejecutante: string;
  items: [WyscoutIndexItem, WyscoutIndexItem];
  timesLabel: string;
}

function detectCloseCornerPairs(items: WyscoutIndexItem[]): CornerPair[] {
  const byGroup = new Map<string, WyscoutIndexItem[]>();
  for (const it of items) {
    if (it.tipo !== "Córner" || it.fase !== "A favor" || !it.ejecutante) continue;
    const key = `${it.seleccion_referencia}|${it.fecha_proveedor}|${it.partido_marcador}|${it.ejecutante}`;
    const arr = byGroup.get(key) ?? [];
    arr.push(it);
    byGroup.set(key, arr);
  }
  const pairs: CornerPair[] = [];
  for (const arr of byGroup.values()) {
    const sorted = [...arr].sort((a, b) => mmssToSec(a.tiempo_mmss) - mmssToSec(b.tiempo_mmss));
    for (let i = 0; i < sorted.length - 1; i++) {
      const a = sorted[i];
      const b = sorted[i + 1];
      const diff = mmssToSec(b.tiempo_mmss) - mmssToSec(a.tiempo_mmss);
      if (diff > 0 && diff <= 90) {
        pairs.push({
          id: `${a.ref_key}-${b.ref_key}`,
          seleccion: a.seleccion_referencia,
          fecha: a.fecha_proveedor,
          partido: a.partido_marcador,
          ejecutante: a.ejecutante,
          items: [a, b],
          timesLabel: `${a.tiempo_mmss} / ${b.tiempo_mmss}`,
        });
      }
    }
  }
  return pairs;
}

export function SpWyscoutIndex({
  items,
  selectedRivalName,
}: {
  items: WyscoutIndexItem[];
  selectedRivalName?: string | null;
}) {
  const selections = useMemo(
    () => Array.from(new Set(items.map((i) => i.seleccion_referencia))).sort((a, b) => a.localeCompare(b, "es")),
    [items],
  );

  const [seleccion, setSeleccion] = useState<string>(() => {
    if (selectedRivalName && selections.some((s) => s.toLowerCase() === selectedRivalName.toLowerCase())) {
      return selections.find((s) => s.toLowerCase() === selectedRivalName.toLowerCase()) ?? "";
    }
    return "";
  });
  const [partido, setPartido] = useState<string>("");
  const [tipo, setTipo] = useState<string>("");
  const [fase, setFase] = useState<string>("");
  const [ejecutante, setEjecutante] = useState<string>("");
  const [focusedRefKeys, setFocusedRefKeys] = useState<string[] | null>(null);
  const [dualPerspective, setDualPerspective] = useState<"Uruguay" | "Argentina">("Uruguay");
  const [viewerRefKey, setViewerRefKey] = useState<string | null>(null);
  const [mediaByMatch, setMediaByMatch] = useState<Record<string, MatchMediaLinks>>({});
  const mediaByMatchRef = useRef<Record<string, MatchMediaLinks>>({});
  const [syncState, setSyncState] = useState<SessionSyncState>(() => emptySessionSyncState());

  useEffect(() => {
    setSyncState(loadSessionSyncState());
  }, []);

  useEffect(() => {
    mediaByMatchRef.current = mediaByMatch;
  }, [mediaByMatch]);

  const revokeLinks = useCallback((links?: MatchMediaLinks) => {
    if (!links) return;
    if (links.fullUrl) URL.revokeObjectURL(links.fullUrl);
    if (links.t1Url) URL.revokeObjectURL(links.t1Url);
    if (links.t2Url) URL.revokeObjectURL(links.t2Url);
  }, []);

  useEffect(() => {
    const releaseAll = () => {
      for (const links of Object.values(mediaByMatchRef.current)) {
        revokeLinks(links);
      }
    };
    window.addEventListener("beforeunload", releaseAll);
    return () => {
      window.removeEventListener("beforeunload", releaseAll);
      releaseAll();
    };
  }, [revokeLinks]);

  const handleSelectFile = useCallback((matchKey: string, slot: "full" | "1T" | "2T", file: File) => {
    const nextUrl = URL.createObjectURL(file);
    setMediaByMatch((prev) => {
      const cur = prev[matchKey] ?? emptyMatchMediaLinks();
      const updated: MatchMediaLinks = { ...cur };
      if (slot === "full") {
        if (cur.fullUrl) URL.revokeObjectURL(cur.fullUrl);
        updated.fullUrl = nextUrl;
      } else if (slot === "1T") {
        if (cur.t1Url) URL.revokeObjectURL(cur.t1Url);
        updated.t1Url = nextUrl;
      } else {
        if (cur.t2Url) URL.revokeObjectURL(cur.t2Url);
        updated.t2Url = nextUrl;
      }
      return { ...prev, [matchKey]: updated };
    });
  }, []);

  const handleSwitchMode = useCallback((matchKey: string, mode: "full" | "split") => {
    setMediaByMatch((prev) => {
      const cur = prev[matchKey] ?? emptyMatchMediaLinks();
      return { ...prev, [matchKey]: { ...cur, mode } };
    });
  }, []);

  const handleUnlinkSlot = useCallback(
    (matchKey: string, slot: "full" | "1T" | "2T" | "all") => {
      setMediaByMatch((prev) => {
        const cur = prev[matchKey];
        if (!cur) return prev;
        if (slot === "all") {
          revokeLinks(cur);
          const next = { ...prev };
          delete next[matchKey];
          return next;
        }
        const updated: MatchMediaLinks = { ...cur };
        if (slot === "full" && cur.fullUrl) {
          URL.revokeObjectURL(cur.fullUrl);
          updated.fullUrl = null;
        }
        if (slot === "1T" && cur.t1Url) {
          URL.revokeObjectURL(cur.t1Url);
          updated.t1Url = null;
        }
        if (slot === "2T" && cur.t2Url) {
          URL.revokeObjectURL(cur.t2Url);
          updated.t2Url = null;
        }
        return { ...prev, [matchKey]: updated };
      });
    },
    [revokeLinks],
  );

  const handleCloseAndRelease = useCallback(
    (matchKey: string) => {
      handleUnlinkSlot(matchKey, "all");
      setViewerRefKey(null);
    },
    [handleUnlinkSlot],
  );

  const handleSaveCalibration = useCallback((matchKey: string, period: MatchPeriod, cal: PeriodCalibration) => {
    setSyncState((prev) => {
      const next: SessionSyncState = {
        ...prev,
        calibrations: {
          ...prev.calibrations,
          [matchKey]: { ...(prev.calibrations[matchKey] ?? {}), [period]: cal },
        },
      };
      saveSessionSyncState(next);
      return next;
    });
  }, []);

  const handleClearCalibration = useCallback((matchKey: string, period: MatchPeriod) => {
    setSyncState((prev) => {
      const curMatch = { ...(prev.calibrations[matchKey] ?? {}) };
      delete curMatch[period];
      const next: SessionSyncState = {
        ...prev,
        calibrations: { ...prev.calibrations, [matchKey]: curMatch },
      };
      saveSessionSyncState(next);
      return next;
    });
  }, []);

  const handleSetPeriodOverride = useCallback((refKey: string, period: MatchPeriod) => {
    setSyncState((prev) => {
      const next: SessionSyncState = {
        ...prev,
        periodOverrides: { ...prev.periodOverrides, [refKey]: period },
      };
      saveSessionSyncState(next);
      return next;
    });
  }, []);
  const [dualModeActive, setDualModeActive] = useState<boolean>(false);
  const [copiedKey, setCopiedKey] = useState<string>("");

  // Sincroniza selección cuando el usuario cambia de rival arriba (si está en el índice)
  useEffect(() => {
    if (!selectedRivalName) return;
    const match = selections.find((s) => s.toLowerCase() === selectedRivalName.toLowerCase());
    if (match) {
      setSeleccion(match);
      setPartido("");
      setFocusedRefKeys(null);
      setDualModeActive(false);
    }
  }, [selectedRivalName, selections]);

  const countsBySelection = useMemo(() => {
    const map: Record<string, number> = {};
    for (const it of items) map[it.seleccion_referencia] = (map[it.seleccion_referencia] ?? 0) + 1;
    return map;
  }, [items]);

  // Destacado 1: partido Argentina–Uruguay visto desde ambas perspectivas sin duplicar filas
  const argUruRows = useMemo(
    () =>
      items
        .filter((i) => /argentina/i.test(i.partido_marcador) && /uruguay/i.test(i.partido_marcador))
        .sort((a, b) => mmssToSec(a.tiempo_mmss) - mmssToSec(b.tiempo_mmss)),
    [items],
  );

  // Destacado 2: pares de córners seguidos del mismo ejecutante (<= 90 s)
  const cornerPairs = useMemo(() => detectCloseCornerPairs(items), [items]);

  const matchOptions = useMemo(() => {
    const base = seleccion ? items.filter((i) => i.seleccion_referencia === seleccion) : items;
    return Array.from(new Set(base.map((i) => i.partido_marcador)));
  }, [items, seleccion]);

  const tipoOptions = useMemo(() => Array.from(new Set(items.map((i) => i.tipo))), [items]);

  const executantOptions = useMemo(() => {
    const base = seleccion ? items.filter((i) => i.seleccion_referencia === seleccion) : items;
    return Array.from(new Set(base.map((i) => i.ejecutante).filter(Boolean))).sort((a, b) => a.localeCompare(b, "es"));
  }, [items, seleccion]);

  const filtered = useMemo(() => {
    if (focusedRefKeys) {
      return items
        .filter((i) => focusedRefKeys.includes(i.ref_key))
        .sort((a, b) => mmssToSec(a.tiempo_mmss) - mmssToSec(b.tiempo_mmss));
    }
    const base = dualModeActive ? argUruRows : items;
    return base
      .filter((i) => {
        if (!dualModeActive && seleccion && i.seleccion_referencia !== seleccion) return false;
        if (partido && i.partido_marcador !== partido) return false;
        if (tipo && i.tipo !== tipo) return false;
        const effectiveFase = dualModeActive && dualPerspective === "Argentina" ? flipPhase(i.fase) : i.fase;
        if (fase && effectiveFase !== fase) return false;
        if (ejecutante === "__none__" && i.ejecutante !== "") return false;
        if (ejecutante && executantOptions.includes(ejecutante) && i.ejecutante !== ejecutante) return false;
        return true;
      })
      .sort((a, b) => {
        if (a.seleccion_referencia !== b.seleccion_referencia) {
          return a.seleccion_referencia.localeCompare(b.seleccion_referencia, "es");
        }
        if (a.partido_marcador !== b.partido_marcador) {
          return a.partido_marcador.localeCompare(b.partido_marcador, "es");
        }
        return mmssToSec(a.tiempo_mmss) - mmssToSec(b.tiempo_mmss);
      });
  }, [items, focusedRefKeys, dualModeActive, argUruRows, seleccion, partido, tipo, fase, dualPerspective, ejecutante, executantOptions]);

  async function copyText(key: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      /* fallback silencioso si el entorno bloquea clipboard */
    }
    setCopiedKey(key);
    setTimeout(() => setCopiedKey((cur) => (cur === key ? "" : cur)), 2000);
  }

  function clearFilters() {
    setSeleccion("");
    setPartido("");
    setTipo("");
    setFase("");
    setEjecutante("");
    setFocusedRefKeys(null);
    setDualModeActive(false);
  }

  const activeViewerItem = useMemo(
    () => (viewerRefKey ? items.find((i) => i.ref_key === viewerRefKey) ?? null : null),
    [viewerRefKey, items],
  );

  const activeViewerSameMatch = useMemo(() => {
    if (!activeViewerItem) return [];
    const mk = getMatchKey(activeViewerItem);
    const inFiltered = filtered.filter((i) => getMatchKey(i) === mk);
    if (inFiltered.some((i) => i.ref_key === activeViewerItem.ref_key)) return inFiltered;
    return items
      .filter((i) => getMatchKey(i) === mk)
      .sort((a, b) => mmssToSec(a.tiempo_mmss) - mmssToSec(b.tiempo_mmss));
  }, [activeViewerItem, filtered, items]);

  return (
    <section id="indice-wyscout" className="card p-4 flex flex-col gap-3.5 scroll-mt-6" data-testid="sp-wyscout-index">
      {/* Cabecera */}
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <h3 className="text-[15px] font-bold text-[#ffffff]">
              2 · Índice Wyscout observado (sin MP4 exportados)
            </h3>
            <span className="st" data-testid="wyscout-total-badge">
              {items.length} referencias · {Object.entries(countsBySelection).map(([k, v]) => `${k} ${v}`).join(" · ")}
            </span>
          </div>
          <p className="text-[11.5px] text-[#8A8A98] mt-0.5">
            Muestra de seguimiento sin rival confirmado · referencias observadas con hora de juego literal (<code>mm:ss</code>)
          </p>
        </div>

        <a
          href={WYSCOUT_URL}
          target="_blank"
          rel="noopener noreferrer"
          data-testid="wyscout-open-link"
          className={BTN_CLS + " border-[#c8ff3e55] text-[#c8ff3e] !whitespace-normal text-left max-w-full leading-snug"}
        >
          Abrir Wyscout (requiere sesión, no abre el clip directamente) ↗
        </a>
      </div>

      {/* Aviso obligatorio de rigor + ruta de consulta */}
      <div
        className="rounded-lg border border-[#ffc46b55] bg-[#ffc46b10] text-[#ffc46b] px-3.5 py-2.5 text-[11.5px] leading-relaxed flex flex-col gap-1"
        data-testid="wyscout-disclaimer"
      >
        <div>
          <b>Alcance y rigor:</b> Etiquetas observadas en Wyscout de 5 partidos de noviembre de 2026, sin MP4 exportados
          y sin validar tácticamente. Fechas según proveedor. <b>No computar tendencias ni asumir cero en partidos sin etiquetas.</b>
        </div>
        <div className="text-[#ededf2] text-[11px]" data-testid="wyscout-consult-path">
          <b className="text-[#c8ff3e]">Ruta de consulta en Wyscout:</b> {CONSULT_PATH}
        </div>
      </div>

      {/* Destacados: (1) Vista dual Argentina–Uruguay sin duplicar y (2) Pares de córners */}
      <div className="grid gap-3 lg:grid-cols-2">
        {argUruRows.length > 0 && (
          <div className="rounded-lg border border-[#2c2c3c] bg-[#0e0e12] p-3 flex flex-col gap-2" data-testid="wyscout-dual-card">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <span className="text-[12px] font-bold text-[#ffffff]">
                Mismo partido desde ambas perspectivas ({argUruRows.length} referencias · sin duplicar)
              </span>
              <span className="text-[10.5px] font-mono text-[#c9c3ff]">
                {argUruRows[0].partido_marcador} ({argUruRows[0].fecha_proveedor})
              </span>
            </div>
            <p className="text-[11px] text-[#9A9AA8]">
              Opera sobre las mismas {argUruRows.length} filas del índice (sin duplicar registros en el total de {items.length}): al cambiar la perspectiva se invierte A favor ↔ En contra.
            </p>
            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                data-testid="wyscout-dual-uruguay"
                onClick={() => {
                  setFocusedRefKeys(null);
                  setDualModeActive(true);
                  setDualPerspective("Uruguay");
                  setSeleccion("");
                  setPartido("");
                }}
                className={
                  BTN_CLS +
                  (dualModeActive && dualPerspective === "Uruguay"
                    ? " border-[#c8ff3e] bg-[#c8ff3e1a] text-[#c8ff3e]"
                    : "")
                }
              >
                Ver como Uruguay ({argUruRows.filter((r) => r.fase === "A favor").length} a favor · {argUruRows.filter((r) => r.fase === "En contra").length} en contra)
              </button>
              <button
                type="button"
                data-testid="wyscout-dual-argentina"
                onClick={() => {
                  setFocusedRefKeys(null);
                  setDualModeActive(true);
                  setDualPerspective("Argentina");
                  setSeleccion("");
                  setPartido("");
                }}
                className={
                  BTN_CLS +
                  (dualModeActive && dualPerspective === "Argentina"
                    ? " border-[#c8ff3e] bg-[#c8ff3e1a] text-[#c8ff3e]"
                    : "")
                }
              >
                Ver como Argentina ({argUruRows.filter((r) => r.fase === "En contra").length} a favor · {argUruRows.filter((r) => r.fase === "A favor").length} en contra)
              </button>
              {dualModeActive && (
                <button type="button" onClick={clearFilters} className={BTN_CLS}>
                  Salir de vista dual
                </button>
              )}
            </div>
          </div>
        )}

        {cornerPairs.length > 0 && (
          <div className="rounded-lg border border-[#2c2c3c] bg-[#0e0e12] p-3 flex flex-col gap-2" data-testid="wyscout-pairs-card">
            <span className="text-[12px] font-bold text-[#ffffff]">
              Pares de córners seguidos para comparar ({cornerPairs.length})
            </span>
            <div className="flex flex-col gap-2">
              {cornerPairs.map((pair, idx) => {
                const active =
                  focusedRefKeys?.length === 2 &&
                  focusedRefKeys.includes(pair.items[0].ref_key) &&
                  focusedRefKeys.includes(pair.items[1].ref_key);
                const pairCopyText = pair.items.map((it) => formatRefText(it)).join("\n");
                return (
                  <div
                    key={pair.id}
                    data-testid={`wyscout-pair-${idx}`}
                    className={
                      "rounded-md border px-2.5 py-2 flex items-center justify-between gap-2 flex-wrap " +
                      (active ? "border-[#c8ff3e] bg-[#c8ff3e12]" : "border-[#242432] bg-[#14141c]")
                    }
                  >
                    <div className="text-[11px] text-[#d8d8e4]">
                      <b className="text-[#c8ff3e]">{pair.seleccion}</b> · {pair.partido} ({pair.fecha}) ·{" "}
                      <span className="font-mono font-bold text-[#ffffff]">{pair.timesLabel}</span> · {pair.ejecutante}
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        data-testid={`wyscout-pair-focus-${idx}`}
                        onClick={() => {
                          setDualModeActive(false);
                          setFocusedRefKeys(active ? null : [pair.items[0].ref_key, pair.items[1].ref_key]);
                        }}
                        className={BTN_CLS}
                      >
                        {active ? "Mostrar todo" : "Comparar par"}
                      </button>
                      <button
                        type="button"
                        onClick={() => copyText("pair-" + pair.id, pairCopyText)}
                        className={BTN_CLS}
                      >
                        {copiedKey === "pair-" + pair.id ? "Copiado ✓" : "Copiar par"}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Pills rápidos por selección + filtros */}
      <div className="flex flex-col gap-2.5 rounded-lg border border-[#242432] bg-[#0e0e12] p-3">
        <div className="flex items-center gap-1.5 flex-wrap">
          <button
            type="button"
            data-testid="wyscout-pill-all"
            onClick={clearFilters}
            className={"chip" + (!seleccion && !dualModeActive && !focusedRefKeys ? " on" : "")}
          >
            Todas ({items.length})
          </button>
          {selections.map((s) => (
            <button
              key={s}
              type="button"
              data-testid={`wyscout-pill-${s}`}
              onClick={() => {
                setDualModeActive(false);
                setFocusedRefKeys(null);
                setSeleccion(s);
                setPartido("");
                setEjecutante("");
              }}
              className={"chip" + (!dualModeActive && !focusedRefKeys && seleccion === s ? " on" : "")}
            >
              {s} ({countsBySelection[s] ?? 0})
            </button>
          ))}
        </div>

        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
          <select
            aria-label="Selección Wyscout"
            data-testid="wyscout-filter-seleccion"
            className={INPUT_CLS}
            value={dualModeActive ? "" : seleccion}
            onChange={(e) => {
              setDualModeActive(false);
              setFocusedRefKeys(null);
              setSeleccion(e.target.value);
              setPartido("");
            }}
          >
            <option value="">Todas las selecciones</option>
            {selections.map((s) => (
              <option key={s} value={s}>
                {s} ({countsBySelection[s] ?? 0})
              </option>
            ))}
          </select>

          <select
            aria-label="Partido Wyscout"
            data-testid="wyscout-filter-partido"
            className={INPUT_CLS}
            value={partido}
            onChange={(e) => {
              setFocusedRefKeys(null);
              setPartido(e.target.value);
            }}
          >
            <option value="">Todos los partidos</option>
            {matchOptions.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>

          <select
            aria-label="Tipo Wyscout"
            data-testid="wyscout-filter-tipo"
            className={INPUT_CLS}
            value={tipo}
            onChange={(e) => {
              setFocusedRefKeys(null);
              setTipo(e.target.value);
            }}
          >
            <option value="">Todos los tipos</option>
            {tipoOptions.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>

          <select
            aria-label="Fase Wyscout"
            data-testid="wyscout-filter-fase"
            className={INPUT_CLS}
            value={fase}
            onChange={(e) => {
              setFocusedRefKeys(null);
              setFase(e.target.value);
            }}
          >
            <option value="">A favor y En contra</option>
            <option value="A favor">A favor</option>
            <option value="En contra">En contra</option>
          </select>

          <select
            aria-label="Ejecutante Wyscout"
            data-testid="wyscout-filter-ejecutante"
            className={INPUT_CLS}
            value={ejecutante}
            onChange={(e) => {
              setFocusedRefKeys(null);
              setEjecutante(e.target.value);
            }}
          >
            <option value="">Todos los ejecutantes</option>
            {executantOptions.map((ex) => (
              <option key={ex} value={ex}>
                {ex}
              </option>
            ))}
            <option value="__none__">Sin ejecutante informado</option>
          </select>
        </div>

        <div className="flex items-center justify-between gap-2 flex-wrap text-[11.5px]">
          <span className="font-semibold text-[#ededf2]" data-testid="wyscout-count">
            {filtered.length} de {items.length} referencias
            {dualModeActive ? ` · Vista como ${dualPerspective} (mismas ${argUruRows.length} filas)` : ""}
          </span>
          <button type="button" onClick={clearFilters} data-testid="wyscout-reset" className={BTN_CLS}>
            Limpiar filtros
          </button>
        </div>
      </div>

      {/* Tabla / tarjetas responsivas */}
      {activeViewerItem && (
        <SpWyscoutLocalViewer
          activeItem={activeViewerItem}
          sameMatchItems={activeViewerSameMatch}
          perspectiveTeam={dualModeActive ? dualPerspective : undefined}
          links={mediaByMatch[getMatchKey(activeViewerItem)] ?? emptyMatchMediaLinks()}
          matchCalibrations={syncState.calibrations[getMatchKey(activeViewerItem)] ?? {}}
          periodOverrides={syncState.periodOverrides}
          onSelectFile={handleSelectFile}
          onSwitchMode={handleSwitchMode}
          onUnlinkSlot={handleUnlinkSlot}
          onSaveCalibration={handleSaveCalibration}
          onClearCalibration={handleClearCalibration}
          onSetPeriodOverride={handleSetPeriodOverride}
          onSelectItem={(it) => setViewerRefKey(it.ref_key)}
          onCloseAndRelease={handleCloseAndRelease}
        />
      )}

      {filtered.length === 0 ? (
        <div className="rounded-lg border border-dashed border-[#323244] bg-[#0e0e12] p-4 text-[12px] text-[#8A8A98]">
          Sin referencias para estos filtros. Probá limpiar los filtros.
        </div>
      ) : (
        <div className="flex flex-col gap-2 max-h-[540px] overflow-y-auto pr-0.5" data-testid="wyscout-rows">
          {filtered.map((item) => {
            const viewAsArg = dualModeActive && dualPerspective === "Argentina";
            const shownTeam = viewAsArg ? "Argentina" : item.seleccion_referencia;
            const shownRival = viewAsArg ? "Uruguay" : item.rival;
            const shownFase = viewAsArg ? flipPhase(item.fase) : item.fase;
            const refText = formatRefText(item, viewAsArg ? "Argentina" : undefined);

            return (
              <article
                key={item.ref_key}
                data-testid="wyscout-row"
                className="rounded-lg border border-[#242432] bg-[#0e0e12] px-3 py-2.5 flex items-center justify-between gap-3 flex-wrap hover:border-[#3e3e52] transition-colors"
              >
                <div className="flex items-center gap-3 flex-wrap min-w-0">
                  <div className="flex flex-col items-center justify-center rounded-md border border-[#c8ff3e44] bg-[#c8ff3e12] px-2.5 py-1 min-w-[66px]">
                    <span className="font-mono text-[13px] font-bold text-[#c8ff3e]" data-testid="wyscout-mmss">
                      {item.tiempo_mmss}
                    </span>
                    <span className="text-[9px] uppercase tracking-wider text-[#9A9AA8]">mm:ss</span>
                  </div>

                  <div className="flex flex-col gap-0.5 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-[12.5px] font-bold text-[#ffffff]">{shownTeam}</span>
                      <span className="text-[11px] text-[#8A8A98]">vs</span>
                      <span className="text-[12px] font-semibold text-[#d8d8e4]">{shownRival}</span>
                      <span className="text-[11px] font-mono px-1.5 py-0.5 rounded bg-[#181822] text-[#ededf2] border border-[#2b2b38]">
                        {item.resultado}
                      </span>
                      <span
                        className={
                          "text-[10.5px] font-semibold px-1.5 py-0.5 rounded " +
                          (shownFase === "A favor"
                            ? "bg-[#7c6bff24] text-[#c9c3ff]"
                            : "bg-[#ffc46b24] text-[#ffc46b]")
                        }
                        data-testid="wyscout-row-fase"
                      >
                        {shownFase}
                      </span>
                      <span className="text-[11px] text-[#C4C4CF]">{item.tipo}</span>
                    </div>
                    <div className="text-[11px] text-[#8A8A98] flex items-center gap-2 flex-wrap">
                      <span>{item.partido_marcador}</span>
                      <span>·</span>
                      <span>Fecha proveedor: {item.fecha_proveedor}</span>
                      <span>·</span>
                      <span>
                        Ejecutante:{" "}
                        <b className={item.ejecutante ? "text-[#ededf2]" : "text-[#6E6E7C] font-normal"}>
                          {item.ejecutante || "No consta"}
                        </b>
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 flex-wrap shrink-0">
                  {isAmbiguous45Plus(item.tiempo_mmss) && !resolvePeriod(item, syncState.periodOverrides) && (
                    <span
                      className="text-[10.5px] font-medium px-1.5 py-0.5 rounded border border-[#ffc46b55] bg-[#ffc46b12] text-[#ffc46b]"
                      data-testid="wyscout-45plus-badge"
                    >
                      45+ (revisar 1T/2T)
                    </span>
                  )}
                  <button
                    type="button"
                    data-testid="wyscout-local-video-btn"
                    onClick={() => {
                      setViewerRefKey(item.ref_key);
                      requestAnimationFrame(() => {
                        document.getElementById("wyscout-local-viewer-anchor")?.scrollIntoView({ behavior: "smooth", block: "nearest" });
                      });
                    }}
                    className={
                      BTN_CLS +
                      (hasAnyMediaLinked(mediaByMatch[getMatchKey(item)])
                        ? " !border-[#c8ff3e66] !text-[#c8ff3e]"
                        : "")
                    }
                  >
                    {hasAnyMediaLinked(mediaByMatch[getMatchKey(item)]) ? "Ver jugada" : "Vincular video"}
                  </button>
                  <button
                    type="button"
                    data-testid="wyscout-copy-btn"
                    onClick={() => copyText(item.ref_key, refText)}
                    className={BTN_CLS}
                  >
                    {copiedKey === item.ref_key ? "Copiado ✓" : "Copiar referencia"}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
