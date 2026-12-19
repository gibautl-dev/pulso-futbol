"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { WyscoutDiscoverySummary, WyscoutExternalLink, WyscoutIndexItem, WyscoutMatchResource, WyscoutVideoCandidate } from "@/lib/pelota-parada/wyscout-index";
import { effectiveDiscoveryStatus, SpWyscoutDiscoveryPanel, SpWyscoutRowDiscovery } from "./SpWyscoutDiscoveryPanel";
import {
  displayMatchLabel,
  displayMatchScore,
  emptySessionSyncState,
  getContrastedPeriod,
  getMatchKey,
  hasScoreDiscrepancy,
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
  let exec = item.ejecutante ? ` · Ejecutante: ${item.ejecutante}` : " · Ejecutante: No consta";
  if (item.ejecutante_complementario) {
    exec += ` · Ejecutante complementario: ${item.ejecutante_complementario}${item.ejecutante_complementario_fuente ? ` (fuente complementaria: ${item.ejecutante_complementario_fuente})` : ""}`;
  }
  const match = hasScoreDiscrepancy(item)
    ? `${displayMatchLabel(item)} (marcador oficial) · registro proveedor: ${item.partido_marcador}`
    : item.partido_marcador;
  const contrasted = item.periodo_contrastado ? ` · Período contrastado: ${item.periodo_contrastado}` : "";
  const outcome = item.desenlace_contrastado ? ` · Desenlace contrastado: ${item.desenlace_contrastado}` : "";
  return `${team} | ${item.fecha_proveedor} | ${match} | ${item.tiempo_mmss} (hora de partido)${contrasted} | ${item.tipo} | ${fase}${exec}${outcome} | Ruta Wyscout: ${CONSULT_PATH}`;
}

function ExternalLink({ link, testId, tone = "link" }: { link: WyscoutExternalLink; testId: string; tone?: "link" | "source" }) {
  return (
    <a
      href={link.url}
      target="_blank"
      rel="noopener noreferrer"
      data-testid={testId}
      className={
        BTN_CLS +
        " inline-flex items-center gap-1 !whitespace-normal leading-snug max-w-full " +
        (tone === "link" ? "!border-[#7c6bff66] !text-[#c9c3ff]" : "!text-[#B8B8C6]")
      }
    >
      {link.label} ↗
    </a>
  );
}

function safeLinks(list: WyscoutExternalLink[] | undefined): WyscoutExternalLink[] {
  return (list ?? []).filter((l) => l && typeof l.url === "string" && /^https:\/\//i.test(l.url));
}

function hasVerifiedDetails(item: WyscoutIndexItem): boolean {
  return Boolean(
    item.periodo_contrastado ||
      item.desenlace_contrastado ||
      item.clave_revision ||
      item.fecha_local ||
      item.ejecutante_complementario ||
      safeLinks(item.enlaces_externos).length > 0 ||
      safeLinks(item.fuentes_verificacion).length > 0,
  );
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
  items: initialItems,
  matchResources = [],
  discoverySummary: initialDiscoverySummary = null,
  candidatesByEventId: initialCandidatesByEventId = {},
  selectedRivalName,
}: {
  items: WyscoutIndexItem[];
  matchResources?: WyscoutMatchResource[];
  discoverySummary?: WyscoutDiscoverySummary | null;
  candidatesByEventId?: Record<string, WyscoutVideoCandidate[]>;
  selectedRivalName?: string | null;
}) {
  const [items, setItems] = useState<WyscoutIndexItem[]>(initialItems);
  const [discoverySummary, setDiscoverySummary] = useState<WyscoutDiscoverySummary | null>(initialDiscoverySummary);
  const [candidatesByEventId, setCandidatesByEventId] = useState<Record<string, WyscoutVideoCandidate[]>>(initialCandidatesByEventId);
  const [discoveryStatusFilter, setDiscoveryStatusFilter] = useState<string>("");
  const [discoveryRunning, setDiscoveryRunning] = useState(false);
  const [discoveryRunError, setDiscoveryRunError] = useState<string | null>(null);
  const [busyCandidateId, setBusyCandidateId] = useState<string | null>(null);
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
    return Array.from(
      new Set(base.flatMap((i) => [i.ejecutante, i.ejecutante_complementario ?? ""]).filter(Boolean)),
    ).sort((a, b) => a.localeCompare(b, "es"));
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
        if (ejecutante === "__none__" && (i.ejecutante !== "" || i.ejecutante_complementario)) return false;
        if (
          ejecutante &&
          executantOptions.includes(ejecutante) &&
          i.ejecutante !== ejecutante &&
          i.ejecutante_complementario !== ejecutante
        )
          return false;
        if (discoveryStatusFilter) {
          const evCands = i.id ? candidatesByEventId[i.id] ?? [] : [];
          if (effectiveDiscoveryStatus(i, evCands) !== discoveryStatusFilter) return false;
        }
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
  }, [items, focusedRefKeys, dualModeActive, argUruRows, seleccion, partido, tipo, fase, dualPerspective, ejecutante, executantOptions, discoveryStatusFilter, candidatesByEventId]);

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
    setDiscoveryStatusFilter("");
    setFocusedRefKeys(null);
    setDualModeActive(false);
  }

  async function handleRunDiscoveryNow() {
    setDiscoveryRunning(true);
    setDiscoveryRunError(null);
    try {
      const res = await fetch("/api/pelota-parada/wyscout-index/discovery/run", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ trigger: "manual" }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        items?: WyscoutIndexItem[];
        discoverySummary?: WyscoutDiscoverySummary;
        candidatesByEventId?: Record<string, WyscoutVideoCandidate[]>;
      };
      if (!res.ok || !data.ok) {
        setDiscoveryRunError(data.error || "No se pudo completar la búsqueda (" + res.status + ").");
        return;
      }
      if (Array.isArray(data.items)) setItems(data.items);
      if (data.discoverySummary) setDiscoverySummary(data.discoverySummary);
      if (data.candidatesByEventId) setCandidatesByEventId(data.candidatesByEventId);
    } catch {
      setDiscoveryRunError("Error de conexión ejecutando la búsqueda automática.");
    } finally {
      setDiscoveryRunning(false);
    }
  }

  async function handleConfirmCandidate(eventId: string, candidateId: string, timestampInput: string) {
    setBusyCandidateId(candidateId);
    setDiscoveryRunError(null);
    try {
      const res = await fetch("/api/pelota-parada/wyscout-index/discovery/review", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "confirm",
          eventId,
          candidateId,
          timestampSeconds: timestampInput.trim() ? timestampInput.trim() : null,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        items?: WyscoutIndexItem[];
        discoverySummary?: WyscoutDiscoverySummary;
        candidatesByEventId?: Record<string, WyscoutVideoCandidate[]>;
      };
      if (!res.ok || !data.ok) {
        setDiscoveryRunError(data.error || "No se pudo confirmar el video.");
        return;
      }
      if (Array.isArray(data.items)) setItems(data.items);
      if (data.discoverySummary) setDiscoverySummary(data.discoverySummary);
      if (data.candidatesByEventId) setCandidatesByEventId(data.candidatesByEventId);
    } catch {
      setDiscoveryRunError("Error de conexión confirmando el video.");
    } finally {
      setBusyCandidateId(null);
    }
  }

  async function handleRejectCandidate(eventId: string, candidateId: string) {
    setBusyCandidateId(candidateId);
    setDiscoveryRunError(null);
    try {
      const res = await fetch("/api/pelota-parada/wyscout-index/discovery/review", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "reject", eventId, candidateId }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        items?: WyscoutIndexItem[];
        discoverySummary?: WyscoutDiscoverySummary;
        candidatesByEventId?: Record<string, WyscoutVideoCandidate[]>;
      };
      if (!res.ok || !data.ok) {
        setDiscoveryRunError(data.error || "No se pudo descartar el candidato.");
        return;
      }
      if (Array.isArray(data.items)) setItems(data.items);
      if (data.discoverySummary) setDiscoverySummary(data.discoverySummary);
      if (data.candidatesByEventId) setCandidatesByEventId(data.candidatesByEventId);
    } catch {
      setDiscoveryRunError("Error de conexión descartando el candidato.");
    } finally {
      setBusyCandidateId(null);
    }
  }

  const metadataByPartido = useMemo(() => {
    const map = new Map<string, NonNullable<WyscoutIndexItem["partido_metadata"]>>();
    for (const it of items) if (it.partido_metadata) map.set(it.partido_marcador, it.partido_metadata);
    return map;
  }, [items]);

  function matchOptionLabel(m: string): string {
    const meta = metadataByPartido.get(m);
    if (meta?.titulo_oficial && meta.titulo_oficial !== m) {
      return `${meta.titulo_oficial} (oficial · proveedor: ${m})`;
    }
    return m;
  }

  // Recursos externos verificados a nivel de partido, filtrados por selección / partido activo.
  const visibleMatchResources = useMemo(() => {
    const partidosOfSelection = (sel: string) =>
      new Set(items.filter((i) => i.seleccion_referencia === sel).map((i) => i.partido_marcador));
    return matchResources.filter((res) => {
      if (!res.url || !/^https:\/\//i.test(res.url)) return false;
      if (partido) return res.partido === partido;
      if (focusedRefKeys) {
        const focused = new Set(items.filter((i) => focusedRefKeys.includes(i.ref_key)).map((i) => i.partido_marcador));
        return focused.has(res.partido);
      }
      if (dualModeActive) {
        return argUruRows.some((r) => r.partido_marcador === res.partido);
      }
      if (seleccion) {
        if (res.seleccion) return res.seleccion === seleccion;
        return partidosOfSelection(seleccion).has(res.partido);
      }
      return true;
    });
  }, [matchResources, items, partido, focusedRefKeys, dualModeActive, argUruRows, seleccion]);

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

      <SpWyscoutDiscoveryPanel
        summary={discoverySummary}
        running={discoveryRunning}
        runError={discoveryRunError}
        statusFilter={discoveryStatusFilter}
        onStatusFilter={(v) => {
          setFocusedRefKeys(null);
          setDiscoveryStatusFilter(v);
        }}
        onRunNow={handleRunDiscoveryNow}
      />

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
                      <b className="text-[#c8ff3e]">{pair.seleccion}</b> · {matchOptionLabel(pair.partido)} ({pair.fecha}) ·{" "}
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
                {matchOptionLabel(m)}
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

      {/* Recursos externos verificados a nivel de partido (solo enlaces, sin incrustar ni descargar medios) */}
      {visibleMatchResources.length > 0 && (
        <div
          className="rounded-lg border border-[#7c6bff55] bg-[#0e0e12] p-3 flex flex-col gap-2"
          data-testid="wyscout-match-resources"
        >
          <span className="text-[12px] font-bold text-[#ffffff]">
            Resúmenes de partido verificados ({visibleMatchResources.length})
          </span>
          {visibleMatchResources.map((res) => {
            const meta = metadataByPartido.get(res.partido);
            const label = meta?.titulo_oficial ?? res.partido;
            return (
              <div
                key={res.id || res.partido + res.url}
                className="flex items-center gap-2 flex-wrap text-[11.5px] text-[#d8d8e4]"
                data-testid="wyscout-match-resource"
                data-partido={res.partido}
              >
                <span className="font-semibold text-[#ededf2]">{label}</span>
                <a
                  href={res.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  data-testid="wyscout-match-resource-link"
                  className={BTN_CLS + " !border-[#7c6bff66] !text-[#c9c3ff] !whitespace-normal leading-snug max-w-full"}
                >
                  {res.label} ↗
                </a>
                {res.nota && <span className="text-[#9A9AA8]">{res.nota}</span>}
              </div>
            );
          })}
        </div>
      )}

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
                data-mmss={item.tiempo_mmss}
                data-partido={item.partido_marcador}
                className="rounded-lg border border-[#242432] bg-[#0e0e12] px-3 py-2.5 flex flex-col gap-2 hover:border-[#3e3e52] transition-colors"
              >
              <div className="flex items-center justify-between gap-3 flex-wrap w-full min-w-0">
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
                      <span
                        className="font-mono text-[11px] px-1.5 py-0.5 rounded bg-[#181822] text-[#ededf2] border border-[#2b2b38]"
                        data-testid="wyscout-row-score"
                      >
                        {displayMatchScore(item)}
                        {hasScoreDiscrepancy(item) ? " oficial" : ""}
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
                      <span data-testid="wyscout-row-match">{displayMatchLabel(item)}</span>
                      {hasScoreDiscrepancy(item) && (
                        <span
                          className="text-[10.5px] px-1.5 py-0.5 rounded border border-[#ffc46b55] bg-[#ffc46b12] text-[#ffc46b]"
                          data-testid="wyscout-score-discrepancy"
                        >
                          {item.partido_metadata?.marcador_proveedor ?? item.resultado} en proveedor / Wyscout
                          {item.partido_metadata?.fuente_url && (
                            <>
                              {" · "}
                              <a
                                href={item.partido_metadata.fuente_url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="underline"
                                data-testid="wyscout-score-source"
                              >
                                {item.partido_metadata.fuente_label ?? "Fuente oficial"} ↗
                              </a>
                            </>
                          )}
                        </span>
                      )}
                      <span>·</span>
                      <span>Fecha proveedor: {item.fecha_proveedor}</span>
                      {item.fecha_local && (
                        <>
                          <span>·</span>
                          <span data-testid="wyscout-fecha-local">Fecha: {item.fecha_local}</span>
                        </>
                      )}
                      <span>·</span>
                      <span>
                        Ejecutante:{" "}
                        <b
                          className={item.ejecutante ? "text-[#ededf2]" : "text-[#6E6E7C] font-normal"}
                          data-testid="wyscout-row-ejecutante"
                        >
                          {item.ejecutante ? `${item.ejecutante} (Wyscout)` : "No consta en Wyscout"}
                        </b>
                      </span>
                      {item.ejecutante_complementario && (
                        <span
                          className="text-[10.5px] px-1.5 py-0.5 rounded border border-[#7c6bff66] bg-[#7c6bff1a] text-[#c9c3ff]"
                          data-testid="wyscout-ejecutante-complementario"
                        >
                          {item.ejecutante_complementario} · fuente complementaria
                          {item.ejecutante_complementario_fuente ? `: ${item.ejecutante_complementario_fuente}` : ""}
                        </span>
                      )}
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
              </div>
              {hasVerifiedDetails(item) && (
                <VerifiedDetails
                  item={item}
                  periodOverrides={syncState.periodOverrides}
                  onSetPeriodOverride={handleSetPeriodOverride}
                />
              )}
              <SpWyscoutRowDiscovery
                item={item}
                candidates={item.id ? candidatesByEventId[item.id] ?? [] : []}
                busyCandidateId={busyCandidateId}
                onConfirm={handleConfirmCandidate}
                onReject={handleRejectCandidate}
              />
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}

function VerifiedDetails({
  item,
  periodOverrides,
  onSetPeriodOverride,
}: {
  item: WyscoutIndexItem;
  periodOverrides: Record<string, MatchPeriod>;
  onSetPeriodOverride: (refKey: string, period: MatchPeriod) => void;
}) {
  const contrasted = getContrastedPeriod(item);
  const override = periodOverrides[item.ref_key];
  const localPeriod: MatchPeriod | null = override === "1T" || override === "2T" ? override : null;
  const links = safeLinks(item.enlaces_externos);
  const sources = safeLinks(item.fuentes_verificacion);
  return (
    <div
      className="w-full min-w-0 rounded-md border border-[#2c2c44] bg-[#11111a] px-2.5 py-2 flex flex-col gap-1.5 text-[11.5px]"
      data-testid="wyscout-verified-details"
    >
      {contrasted && (
        <div className="flex items-center gap-2 flex-wrap" data-testid="wyscout-contrasted-period">
          <span className="text-[10.5px] font-semibold px-1.5 py-0.5 rounded border border-[#c8ff3e66] bg-[#c8ff3e14] text-[#c8ff3e]">
            {contrasted} contrastado
          </span>
          {localPeriod && localPeriod !== contrasted && (
            <span className="text-[#ffc46b]" data-testid="wyscout-local-period-note">
              Corrección local en esta sesión: {localPeriod === "1T" ? "1T (45+)" : "2T"}
            </span>
          )}
          <span className="text-[#9A9AA8]">Corregir localmente (1T / 2T), solo en esta sesión:</span>
          <button
            type="button"
            data-testid="wyscout-row-period-1T"
            aria-pressed={localPeriod === "1T"}
            onClick={() => onSetPeriodOverride(item.ref_key, "1T")}
            className={BTN_CLS + (localPeriod === "1T" ? " !border-[#c8ff3e] !text-[#c8ff3e]" : "")}
          >
            1T (45+)
          </button>
          <button
            type="button"
            data-testid="wyscout-row-period-2T"
            aria-pressed={(localPeriod ?? contrasted) === "2T"}
            onClick={() => onSetPeriodOverride(item.ref_key, "2T")}
            className={BTN_CLS + ((localPeriod ?? contrasted) === "2T" ? " !border-[#c8ff3e] !text-[#c8ff3e]" : "")}
          >
            2T
          </button>
        </div>
      )}
      {item.desenlace_contrastado && (
        <div className="text-[#ededf2]" data-testid="wyscout-desenlace">
          <b className="text-[#c8ff3e]">Desenlace contrastado:</b> {item.desenlace_contrastado}
        </div>
      )}
      {item.clave_revision && (
        <div className="text-[#ededf2]" data-testid="wyscout-clave-revision">
          <b className="text-[#c9c3ff]">Clave de revisión sugerida:</b> {item.clave_revision}
        </div>
      )}
      {(links.length > 0 || sources.length > 0) && (
        <div className="flex items-center gap-1.5 flex-wrap">
          {links.map((l, i) => (
            <ExternalLink key={l.url + i} link={l} testId="wyscout-external-link" />
          ))}
          {sources.map((l, i) => (
            <ExternalLink key={l.url + i} link={l} testId="wyscout-source-link" tone="source" />
          ))}
        </div>
      )}
      <div className="text-[10.5px] text-[#7E7E8C]">Enlaces externos verificados: se abren en otra pestaña; no se descarga ni se incrusta ningún medio.</div>
    </div>
  );
}
