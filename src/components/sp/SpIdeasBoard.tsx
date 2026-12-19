"use client";

import { useEffect, useState } from "react";
import { LEAGUES, leagueName, SUGGESTION_LABEL, type SpWatchTeam } from "@/lib/sp/catalog";
import type { PilotEvent } from "@/lib/pelota-parada/piloto-domain";
import { ClassificationNote, FilterBar, IdeasRepo, Limitation, VideoSearch, type Filters } from "./SpParts";
import type { ArsenalCornerId } from "@/lib/pelota-parada/arsenal-ideas";
import { SpArsenalCornersBlock } from "./SpArsenalCornersBlock";
import { SpVerifiedClips } from "./SpVerifiedClips";

type Suggestion = { league: string; team: string; why: string };

export function SpIdeasBoard({ initialTeam, verifiedClubEvents = [], initialSavedArsenalKeys = [] }: { initialTeam?: string; verifiedClubEvents?: PilotEvent[]; initialSavedArsenalKeys?: ArsenalCornerId[] }) {
  const [leagues, setLeagues] = useState<string[]>(["premier"]);
  const [watch, setWatch] = useState<SpWatchTeam[]>([]);
  const [active, setActive] = useState<{ team: string; league: string } | null>(initialTeam ? { team: initialTeam, league: LEAGUES.find((l) => l.teams.includes(initialTeam))?.id ?? "otra" } : null);
  const [filters, setFilters] = useState<Filters>({ tipo: "todos", fase: "todas", months: 12 });
  const [sugg, setSugg] = useState<{ label: string; note: string; suggestions: Suggestion[] } | null>(null);
  const [custom, setCustom] = useState("");
  const [err, setErr] = useState("");

  async function loadWatch() {
    try {
      const res = await fetch("/api/pelota-parada/teams");
      const j = await res.json();
      if (res.ok) setWatch(j.teams as SpWatchTeam[]);
    } catch {
      /* sin red: queda vacío */
    }
  }
  useEffect(() => {
    loadWatch();
  }, []);

  async function addTeam(league: string, team: string, origin: "manual" | "sugerencia_ia" = "manual") {
    setErr("");
    const res = await fetch("/api/pelota-parada/teams", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ league, team, origin }) });
    if (!res.ok) setErr((await res.json()).error ?? "No se pudo agregar.");
    await loadWatch();
  }
  async function removeTeam(id: number) {
    await fetch("/api/pelota-parada/teams?id=" + id, { method: "DELETE" });
    await loadWatch();
  }
  async function suggest() {
    const res = await fetch("/api/pelota-parada/suggest?leagues=" + leagues.join(","));
    setSugg(await res.json());
  }
  const isWatched = (league: string, team: string) => watch.find((w) => w.league === league && w.team === team);

  return (
    <>
      <div className="flex items-end justify-between gap-3 flex-wrap">
        <div>
          <h1 className="text-[21px] font-bold tracking-tight">Pelota parada · Ideas</h1>
          <p className="text-[11.5px] text-[#8A8A98] mt-1">Repositorio de jugadas de pelota parada de los mejores equipos de las ligas top, para ataque y defensa</p>
        </div>
        <span className="st lime">Videos públicos reales · sin métricas</span>
      </div>
      <SpArsenalCornersBlock initialSavedKeys={initialSavedArsenalKeys} />
      <SpVerifiedClips
        title="Ideas con video verificado (Clubes)"
        subtitle="Clips privados recortados de clubes (sin mezclar selecciones) con acceso directo a Preparación, Ejecución y Resolución"
        badge={`${verifiedClubEvents.length} jugadas · Clubes`}
        events={verifiedClubEvents}
        allowFilters
        note="Muestra parcial revisada visualmente (Brentford–Chelsea), pendiente de validación técnica del cuerpo técnico. No calcular frecuencias del partido."
        testId="sp-ideas-verified"
      />
      <ClassificationNote />

      <div className="card p-4 flex flex-col gap-3" data-testid="sp-leagues">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h4 className="text-[13px] font-bold">1 · Elegí ligas y equipos</h4>
          <button className="cta" onClick={suggest} data-testid="sp-suggest">Sugerir equipos (IA)</button>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {LEAGUES.map((l) => (
            <button key={l.id} className={"chip" + (leagues.includes(l.id) ? " on" : "")} onClick={() => setLeagues((s) => (s.includes(l.id) ? s.filter((x) => x !== l.id) : [...s, l.id]))} data-testid={"sp-league-" + l.id}>
              {l.name}
            </button>
          ))}
        </div>
        {sugg && (
          <div className="rounded-lg border border-[#9e8cff55] bg-[#9e8cff10] p-3 flex flex-col gap-2" data-testid="sp-suggestions">
            <div className="flex flex-wrap items-center gap-2">
              <span className="st lav">{SUGGESTION_LABEL}</span>
              <span className="text-[10.5px] text-[#8A8A98]">{sugg.note}</span>
            </div>
            {!sugg.suggestions.length && <p className="text-[12px] text-[#8A8A98]">Sin sugerencias curadas para estas ligas todavía. Elegí equipos a mano.</p>}
            {sugg.suggestions.map((s) => (
              <div key={s.team} className="flex flex-wrap items-center gap-2 text-[12px]">
                <b>{s.team}</b>
                <span className="text-[10.5px] text-[#8A8A98]">{leagueName(s.league)}</span>
                <span className="text-[#C4C4CF] flex-1 min-w-[200px]">{s.why}</span>
                {isWatched(s.league, s.team) ? (
                  <span className="st lime">Agregado</span>
                ) : (
                  <button className="chip" onClick={() => addTeam(s.league, s.team, "sugerencia_ia")}>+ Agregar</button>
                )}
                <button className="chip" onClick={() => setActive({ team: s.team, league: s.league })}>Ver ideas</button>
              </div>
            ))}
          </div>
        )}
        {LEAGUES.filter((l) => leagues.includes(l.id)).map((l) => (
          <div key={l.id} className="flex flex-col gap-1.5">
            <span className="text-[10.5px] uppercase tracking-wider text-[#6E6E7C]">{l.name} · equipos de referencia (verificar categoría de la temporada)</span>
            <div className="flex flex-wrap gap-1.5">
              {l.teams.map((t) => (
                <button key={t} className={"chip" + (active?.team === t ? " on" : isWatched(l.id, t) ? " tag" : "")} onClick={() => setActive({ team: t, league: l.id })} data-testid={"sp-team-" + t.replace(/\s+/g, "-")}>
                  {isWatched(l.id, t) ? "★ " : ""}{t}
                </button>
              ))}
            </div>
          </div>
        ))}
        <div className="flex flex-wrap items-center gap-2">
          <div className="search !min-w-[220px]">
            <input value={custom} onChange={(e) => setCustom(e.target.value)} placeholder="Otro equipo (ej.: Inter Miami)" maxLength={80} />
          </div>
          <button className="chip" disabled={custom.trim().length < 2} onClick={() => { setActive({ team: custom.trim(), league: "otra" }); }}>Ver ideas</button>
          {err && <span className="text-[11px] text-[#ff8a8a]">{err}</span>}
        </div>
        <div className="flex flex-col gap-1.5">
          <span className="text-[10.5px] uppercase tracking-wider text-[#6E6E7C]">Mis equipos elegidos ({watch.length})</span>
          <div className="flex flex-wrap gap-1.5" data-testid="sp-watch">
            {!watch.length && <span className="text-[11.5px] text-[#8A8A98]">Ninguno todavía. Agregá con ★ o desde las sugerencias.</span>}
            {watch.map((w) => (
              <span key={w.id} className={"chip" + (active?.team === w.team ? " on" : "")}>
                <button onClick={() => setActive({ team: w.team, league: w.league })}>{w.team}</button>
                <span className="opacity-60 text-[10px]">{w.origin === "sugerencia_ia" ? "IA" : leagueName(w.league)}</span>
                <button onClick={() => removeTeam(w.id)} title="Sacar de mis equipos" aria-label={"Sacar " + w.team}>×</button>
              </span>
            ))}
          </div>
        </div>
      </div>

      {active ? (
        <>
          <div className="card p-4 flex flex-col gap-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="text-[13px] font-bold">2 · Ideas de {active.team} <span className="text-[#8A8A98] font-normal">· {active.league === "otra" ? "otro equipo" : leagueName(active.league)}</span></h4>
              {!isWatched(active.league, active.team) && <button className="chip" onClick={() => addTeam(active.league, active.team)} data-testid="sp-watch-add">★ Agregar a mis equipos</button>}
            </div>
            <FilterBar value={filters} onChange={setFilters} />
            <Limitation compact />
          </div>
          <VideoSearch
            subject={active.team}
            kind="equipo"
            filters={filters}
            ctx={{ equipo: active.team, liga: active.league === "otra" ? "" : leagueName(active.league) }}
            heading={"Videos públicos de pelota parada · " + active.team}
          />
        </>
      ) : (
        <div className="card p-4 text-[12px] text-[#8A8A98]">Elegí un equipo (o tocá “Sugerir equipos (IA)”) para ver jugadas de pelota parada.</div>
      )}

      <IdeasRepo />
    </>
  );
}
