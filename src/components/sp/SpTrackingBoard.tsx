"use client";

import { useEffect, useMemo, useState } from "react";
import { eventInvolvesTeam, isSameTeam, type PilotEvent } from "@/lib/pelota-parada/piloto-domain";
import { KIND_LABEL, type SpEntity, type SpKind } from "@/lib/sp/catalog";
import { ClassificationNote, FilterBar, IdeasRepo, Limitation, MetricsEmpty, VideoSearch, type Filters } from "./SpParts";
import type { WyscoutDiscoverySummary, WyscoutIndexItem, WyscoutMatchResource, WyscoutVideoCandidate } from "@/lib/pelota-parada/wyscout-index";
import { SpVerifiedClips } from "./SpVerifiedClips";
import { SpWyscoutIndex } from "./SpWyscoutIndex";

export type TrackingMode = "propios" | "selecciones" | "rivales";

const CFG: Record<TrackingMode, { title: string; sub: string; kinds: SpKind[]; addKind: SpKind; addLabel: string }> = {
  propios: {
    title: "Seguimiento de jugadores propios",
    sub: "Jugadores de la Selección en sus clubes: sus jugadas de pelota parada de los últimos partidos",
    kinds: ["jugador_propio"],
    addKind: "jugador_propio",
    addLabel: "Seguir jugador de la Selección",
  },
  selecciones: {
    title: "Seguimiento de jugadores de otras selecciones",
    sub: "Ejecutantes y referentes de posibles rivales, para anticipar su pelota parada",
    kinds: ["jugador_rival"],
    addKind: "jugador_rival",
    addLabel: "Seguir jugador de otra selección",
  },
  rivales: {
    title: "Seguimiento de rivales",
    sub: "Constantes (Eliminatorias, análisis de los últimos 2 años) y únicos (se activan a demanda para un rival poco habitual)",
    kinds: ["rival_constante", "rival_unico"],
    addKind: "rival_unico",
    addLabel: "Activar seguimiento de rival único",
  },
};

function defaultMonths(e: SpEntity): number {
  return e.window_months || (e.kind === "rival_constante" ? 24 : 6);
}

const CONMEBOL_FALLBACK_RIVALS: SpEntity[] = [
  "Bolivia", "Brasil", "Chile", "Colombia", "Ecuador", "Paraguay", "Perú", "Uruguay", "Venezuela",
].map((name, i) => ({
  id: -(i + 1),
  kind: "rival_constante",
  name,
  team: null,
  nation: name,
  competition: "Eliminatorias CONMEBOL",
  window_months: 24,
  active: true,
  notes: null,
  created_by: "precarga",
  created_at: "",
}));

export function SpTrackingBoard({
  mode,
  initial,
  pilotEvents = [],
  wyscoutItems = [],
  wyscoutMatchResources = [],
  wyscoutDiscoverySummary = null,
  wyscoutCandidatesByEventId = {},
}: {
  mode: TrackingMode;
  initial?: string;
  pilotEvents?: PilotEvent[];
  wyscoutItems?: WyscoutIndexItem[];
  wyscoutMatchResources?: WyscoutMatchResource[];
  wyscoutDiscoverySummary?: WyscoutDiscoverySummary | null;
  wyscoutCandidatesByEventId?: Record<string, WyscoutVideoCandidate[]>;
}) {
  const cfg = CFG[mode];
  const [entities, setEntities] = useState<SpEntity[] | null>(null);
  const [sel, setSel] = useState<number | null>(null);
  const [filters, setFilters] = useState<Filters>({ tipo: "todos", fase: "todas", months: 6 });
  const [form, setForm] = useState({ name: "", team: "", nation: "", competition: "" });
  const [err, setErr] = useState("");
  const [showPaused, setShowPaused] = useState(false);

  async function load(selectName?: string) {
    try {
      const res = await fetch("/api/pelota-parada/entities?kinds=" + cfg.kinds.join(","));
      const j = await res.json();
      if (!res.ok) throw new Error(j.error ?? "Error");
      const list = j.entities as SpEntity[];
      setEntities(list);
      const want = selectName ? list.find((e) => e.name.toLowerCase() === selectName.toLowerCase()) : null;
      if (want) pick(want);
    } catch (e) {
      if (mode === "rivales") {
        setEntities(CONMEBOL_FALLBACK_RIVALS);
        const want = selectName ? CONMEBOL_FALLBACK_RIVALS.find((x) => x.name.toLowerCase() === selectName.toLowerCase()) : null;
        if (want) pick(want);
      } else {
        setErr(e instanceof Error ? e.message : "No se pudo cargar.");
        setEntities([]);
      }
    }
  }
  useEffect(() => {
    load(initial);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function pick(e: SpEntity) {
    setSel(e.id);
    setFilters((f) => ({ ...f, months: defaultMonths(e) }));
  }
  const current = entities?.find((e) => e.id === sel) ?? null;

  async function add() {
    setErr("");
    const res = await fetch("/api/pelota-parada/entities", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind: cfg.addKind, name: form.name, team: form.team, nation: mode === "propios" ? "Argentina" : form.nation, competition: form.competition }),
    });
    const j = await res.json();
    if (!res.ok) return setErr(j.error ?? "No se pudo agregar.");
    const name = form.name;
    setForm({ name: "", team: "", nation: "", competition: "" });
    await load(name);
  }
  async function toggle(e: SpEntity) {
    await fetch("/api/pelota-parada/entities", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: e.id, active: !e.active }) });
    await load();
  }

  const groups = useMemo(() => {
    const list = (entities ?? []).filter((e) => showPaused || e.active);
    if (mode === "rivales")
      return [
        { title: "Rivales constantes · Eliminatorias CONMEBOL (ventana 2 años)", items: list.filter((e) => e.kind === "rival_constante") },
        { title: "Rivales únicos (activados a demanda)", items: list.filter((e) => e.kind === "rival_unico") },
      ];
    if (mode === "selecciones") {
      const by = new Map<string, SpEntity[]>();
      for (const e of list) by.set(e.nation ?? "Sin selección", [...(by.get(e.nation ?? "Sin selección") ?? []), e]);
      return [...by.entries()].sort().map(([n, items]) => ({ title: n, items }));
    }
    return [{ title: "Jugadores de la Selección seguidos", items: list }];
  }, [entities, mode, showPaused]);

  const isPlayer = current && (current.kind === "jugador_propio" || current.kind === "jugador_rival");

  // Subconjuntos de video verificado (NUNCA mezclar clubes con selecciones)
  const argentinaVerified = useMemo(
    () => pilotEvents.filter((e) => e.ambito === "seleccion" && eventInvolvesTeam(e, "Argentina")),
    [pilotEvents],
  );
  const otherSelectionsVerified = useMemo(
    () => pilotEvents.filter((e) => e.ambito === "seleccion" && !isSameTeam(e.equipo_ejecutante, "Argentina")),
    [pilotEvents],
  );
  const rivalVerifiedForCurrent = useMemo(() => {
    if (mode !== "rivales") return [];
    const selOnly = pilotEvents.filter((e) => e.ambito === "seleccion");
    if (!current) return selOnly.filter((e) => !isSameTeam(e.equipo_ejecutante, "Argentina"));
    return selOnly.filter((e) => eventInvolvesTeam(e, current.name));
  }, [mode, pilotEvents, current]);

  return (
    <>
      <div className="flex items-end justify-between gap-3 flex-wrap">
        <div>
          <h1 className="text-[21px] font-bold tracking-tight">Pelota parada · {cfg.title.replace("Seguimiento de ", "")}</h1>
          <p className="text-[11.5px] text-[#8A8A98] mt-1">{cfg.sub}</p>
        </div>
        <span className="st lime">Solo nombres reales · videos públicos · sin métricas inventadas</span>
      </div>
      {mode === "propios" && (
        <SpVerifiedClips
          title="Video verificado · Selección Argentina"
          subtitle="Jugadas verificadas de partidos de la Selección Argentina diferenciando Ejecución (Ataque) y Defensa"
          badge={`${argentinaVerified.length} jugadas · Selección Argentina`}
          events={argentinaVerified}
          fixedReferenceTeam="Argentina"
          allowFilters
          note="Asociado al partido de Selección Argentina (Argentina–Benín); pendiente de etiquetar ejecutante individual en los metadatos y pendiente de validación técnica del cuerpo técnico."
          testId="sp-propios-verified"
        />
      )}
      {mode === "selecciones" && (
        <SpVerifiedClips
          title="Video verificado · Otras selecciones"
          subtitle="Jugadas verificadas ejecutadas por selecciones rivales (sin mezclar clubes)"
          badge={`${otherSelectionsVerified.length} jugadas · Selecciones rivales`}
          events={otherSelectionsVerified}
          allowFilters
          note="Muestra parcial revisada visualmente (solo selecciones; los partidos de clubes como Brentford–Chelsea se consultan en Ideas)."
          emptyTitle="Todavía no hay clips verificados de otras selecciones"
          emptyText="Cuando se importen lotes de selecciones rivales, aparecerán acá separados de los clubes."
          testId="sp-selecciones-verified"
        />
      )}
      <ClassificationNote />

      <div className="card p-4 flex flex-col gap-3" data-testid="sp-entities">
        {entities === null && <p className="text-[12px] text-[#8A8A98]">Cargando…</p>}
        {groups.map((g) => (
          <div key={g.title} className="flex flex-col gap-1.5">
            <span className="text-[10.5px] uppercase tracking-wider text-[#6E6E7C]">{g.title}</span>
            <div className="flex flex-wrap gap-1.5">
              {!g.items.length && <span className="text-[11.5px] text-[#8A8A98]">{mode === "rivales" ? "Ninguno activo. Activá uno abajo cuando haya un rival poco habitual." : "Ninguno todavía."}</span>}
              {g.items.map((e) => (
                <button key={e.id} className={"chip" + (sel === e.id ? " on" : "") + (e.active ? "" : " opacity-50")} onClick={() => pick(e)} data-testid={"sp-entity-" + e.name.replace(/\s+/g, "-")}>
                  {e.name}
                  {e.team ? <span className="opacity-60 text-[10px]">{e.team}</span> : null}
                  {!e.active && <span className="text-[10px]">(pausado)</span>}
                </button>
              ))}
            </div>
          </div>
        ))}
        <label className="text-[11px] text-[#8A8A98] flex items-center gap-1.5">
          <input type="checkbox" checked={showPaused} onChange={(e) => setShowPaused(e.target.checked)} /> Mostrar pausados
        </label>
        <div className="border-t border-[#24242e] pt-3 flex flex-col gap-2">
          <span className="text-[11.5px] font-semibold text-[#C4C4CF]">{cfg.addLabel}</span>
          <div className="flex flex-wrap gap-2">
            <div className="search"><input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder={mode === "rivales" ? "Rival (ej.: Japón)" : "Nombre del jugador"} maxLength={80} data-testid="sp-add-name" /></div>
            {mode !== "rivales" && <div className="search"><input value={form.team} onChange={(e) => setForm({ ...form, team: e.target.value })} placeholder="Club (opcional)" maxLength={80} /></div>}
            {mode === "selecciones" && <div className="search"><input value={form.nation} onChange={(e) => setForm({ ...form, nation: e.target.value })} placeholder="Selección (ej.: Brasil)" maxLength={60} /></div>}
            {mode === "rivales" && <div className="search"><input value={form.competition} onChange={(e) => setForm({ ...form, competition: e.target.value })} placeholder="Contexto (ej.: amistoso marzo)" maxLength={80} /></div>}
            <button className="cta" disabled={form.name.trim().length < 2} onClick={add}>{mode === "rivales" ? "Activar seguimiento" : "Seguir"}</button>
          </div>
          {err && <span className="text-[11px] text-[#ff8a8a]">{err}</span>}
        </div>
      </div>

      {current ? (
        <>
          <div className="card p-4 flex flex-col gap-2.5" data-testid="sp-entity-panel">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h4 className="text-[15px] font-bold">{current.name}</h4>
                <div className="text-[11px] text-[#8A8A98]">
                  {KIND_LABEL[current.kind]}
                  {current.team ? " · " + current.team : ""}
                  {current.nation && current.nation !== current.name ? " · " + current.nation : ""}
                  {current.competition ? " · " + current.competition : ""}
                  {" · ventana por defecto: " + (current.window_months >= 24 ? "2 años" : current.window_months + " meses")}
                </div>
              </div>
              <button className="chip" onClick={() => toggle(current)}>{current.active ? "Pausar seguimiento" : "Reanudar seguimiento"}</button>
            </div>
            <MetricsEmpty name={current.name} />
            <FilterBar value={filters} onChange={setFilters} windowNote={current.kind === "rival_constante" ? "Rival constante: análisis de los últimos 2 años" : undefined} />
            <Limitation compact />
          </div>
          {mode === "rivales" && (
            <SpVerifiedClips
              title={`1 · Video verificado (privado) · ${current.name}`}
              subtitle="Clips privados verificados exclusivamente de selecciones (sin mezclar clubes ni inventar datos)"
              badge={`${rivalVerifiedForCurrent.length} clips verificados`}
              events={rivalVerifiedForCurrent}
              fixedReferenceTeam={current.name}
              emptyTitle={`Sin clips verificados de ${current.name} todavía`}
              emptyText={`Todavía no hay material verificado de ${current.name} cargado en el storage privado. Cuando llegue el lote autorizado de ${current.name}, se incorpora por importación incremental (MP4 + eventos.json) sin tocar datos previos. Hoy en selecciones rivales hay ${otherSelectionsVerified.length} clips verificados de Benín (A04, A07).`}
              testId="sp-rivales-verified"
            />
          )}
          {mode === "rivales" && wyscoutItems.length > 0 && (
            <SpWyscoutIndex items={wyscoutItems} matchResources={wyscoutMatchResources} discoverySummary={wyscoutDiscoverySummary} candidatesByEventId={wyscoutCandidatesByEventId} selectedRivalName={current.name} />
          )}
          <div className="flex flex-col gap-3" data-testid={mode === "rivales" ? "sp-rivales-public" : undefined}>
            {mode === "rivales" && (
              <div className="flex items-center justify-between gap-2 flex-wrap pt-1">
                <h3 className="text-[14px] font-bold text-[#ededf2]">
                  3 · Búsqueda pública externa (YouTube) · {current.name}
                </h3>
                <span className="st lav">Fuente pública externa · no verificado por el CT</span>
              </div>
            )}
            <VideoSearch
              subject={current.name}
              kind={current.kind}
              filters={filters}
              ctx={isPlayer ? { jugador: current.name, equipo: current.team ?? "", entity_id: current.id } : { equipo: current.name, liga: current.competition ?? "", entity_id: current.id }}
              heading={(mode === "rivales" ? "Búsqueda pública (YouTube) · " : "Pelota parada reciente · ") + current.name}
            />
            <IdeasRepo title={"Ideas guardadas de " + current.name} scope={{ entityId: current.id, name: current.name }} filters={filters} />
          </div>
        </>
      ) : (
        <div className="flex flex-col gap-3">
          {mode === "rivales" && (
            <SpVerifiedClips
              title="1 · Video verificado (privado · selecciones rivales)"
              subtitle="Elegí un rival arriba (ej.: Paraguay) para filtrar su estado verificado y su búsqueda pública por separado"
              badge={`${otherSelectionsVerified.length} clips · Selecciones`}
              events={otherSelectionsVerified}
              note="Solo selecciones: nunca se mezclan clubes (Brentford–Chelsea está en Ideas)."
              testId="sp-rivales-verified"
            />
          )}
          {mode === "rivales" && wyscoutItems.length > 0 && (
            <SpWyscoutIndex items={wyscoutItems} matchResources={wyscoutMatchResources} discoverySummary={wyscoutDiscoverySummary} candidatesByEventId={wyscoutCandidatesByEventId} selectedRivalName={initial} />
          )}
          <div className="card p-4 text-[12px] text-[#8A8A98]">Elegí {mode === "rivales" ? "un rival arriba" : "un jugador"} para consultar también la búsqueda pública externa (YouTube).</div>
        </div>
      )}
    </>
  );
}
