"use client";

import Link from "next/link";
import { useState } from "react";
import { FIFA_WINDOW, SAMPLE_LABEL, SQUAD_STATUS } from "@/data/sample-extra";
import { events, players, workload } from "@/lib/fixture";
import { REAL_PROFILES } from "@/data/real-matches";
import type { Player, PlayerRole } from "@/lib/types";
import { BTN_GHOST, copyText, printCss, useLocalNote } from "./FichaArqueroTools";

const ROLES: { id: PlayerRole | "all"; label: string }[] = [
  { id: "arquero", label: "Arqueros" },
  { id: "all", label: "Todo el plantel" },
  { id: "defensor", label: "Defensores" },
  { id: "volante", label: "Volantes" },
  { id: "delantero", label: "Delanteros" },
];

const WINDOW_LABEL = { convocable: "Convocable", a_evaluar: "A evaluar", no_disponible: "No disponible" } as const;

const SAMPLE_NOTICE =
  "Datos de muestra / prototipo ilustrativo: no afirma convocatoria ni disponibilidad real. El criterio final es del cuerpo técnico.";

type StatusFilter = "todos" | "convocable" | "a_evaluar" | "no_disponible" | "alerta" | "carga_alta";
type SortKey = "arqueros" | "minutos" | "carga" | "estado";

const STATUS_FILTERS: { id: StatusFilter; label: string }[] = [
  { id: "todos", label: "Todos los estados" },
  { id: "convocable", label: "Convocable (muestra)" },
  { id: "a_evaluar", label: "A evaluar (muestra)" },
  { id: "no_disponible", label: "No disponible (muestra)" },
  { id: "alerta", label: "Con alerta de carga" },
  { id: "carga_alta", label: "Carga alta (≥ 1,10)" },
];

const SORTS: { id: SortKey; label: string }[] = [
  { id: "arqueros", label: "Arqueros primero" },
  { id: "minutos", label: "Más minutos (6 P.)" },
  { id: "carga", label: "Mayor carga" },
  { id: "estado", label: "Estado de muestra" },
];

const WINDOW_ORDER = { convocable: 0, a_evaluar: 1, no_disponible: 2 } as const;
const HIGH_LOAD = 1.1;

function statusOf(p: Player) {
  return SQUAD_STATUS.find((s) => s.playerId === p.id);
}
function fmtLoad(n: number) {
  return n.toFixed(2).replace(".", ",");
}

export function PlantelBoard() {
  const [role, setRole] = useState<PlayerRole | "all">("arquero");
  const [status, setStatus] = useState<StatusFilter>("todos");
  const [sort, setSort] = useState<SortKey>("arqueros");
  const [notes, setNotes] = useLocalNote("pf-plantel-notas-ct");
  const [copied, setCopied] = useState(false);

  const real = players.filter((p) => p.source === "real");
  const sampleAll = players.filter((p) => p.source !== "real");
  const byRole = sampleAll.filter((p) => role === "all" || p.role === role);
  const matchesStatus = (p: Player) => {
    const st = statusOf(p);
    if (status === "todos") return true;
    if (status === "alerta") return Boolean(st?.alert);
    if (status === "carga_alta") return p.loadIndex >= HIGH_LOAD;
    return st?.window === status;
  };
  const sample = byRole.filter(matchesStatus).sort((a, b) => {
    if (sort === "minutos") return b.minutesLast6 - a.minutesLast6 || b.loadIndex - a.loadIndex;
    if (sort === "carga") return b.loadIndex - a.loadIndex || b.minutesLast6 - a.minutesLast6;
    if (sort === "estado") {
      const wa = statusOf(a)?.window;
      const wb = statusOf(b)?.window;
      return (wa ? WINDOW_ORDER[wa] : 3) - (wb ? WINDOW_ORDER[wb] : 3) || b.minutesLast6 - a.minutesLast6;
    }
    return (a.role === "arquero" ? -1 : 0) - (b.role === "arquero" ? -1 : 0);
  });

  const countStatus = (f: StatusFilter) =>
    byRole.filter((p) => {
      const st = statusOf(p);
      if (f === "todos") return true;
      if (f === "alerta") return Boolean(st?.alert);
      if (f === "carga_alta") return p.loadIndex >= HIGH_LOAD;
      return st?.window === f;
    }).length;

  const roleLabel = ROLES.find((r) => r.id === role)?.label ?? "";
  const statusLabel = STATUS_FILTERS.find((s) => s.id === status)?.label ?? "";
  const sortLabel = SORTS.find((s) => s.id === sort)?.label ?? "";

  function buildText() {
    const lines: string[] = [];
    lines.push("PULSO FÚTBOL · Plantel y citación · Resumen para el CT");
    lines.push(SAMPLE_NOTICE);
    lines.push("");
    lines.push("Vista: " + roleLabel + " · Filtro: " + statusLabel + " · Orden: " + sortLabel);
    lines.push(sample.length + " jugador" + (sample.length === 1 ? "" : "es") + " de muestra en esta vista");
    lines.push("");
    sample.forEach((p, i) => {
      const st = statusOf(p);
      lines.push(
        i + 1 + ". " + p.displayName + " (" + p.positionLabel + ", genérico) · " + p.minutesLast6 + "' en 6 partidos · carga " +
          fmtLoad(p.loadIndex) + " (" + p.loadLabel + ") · fecha FIFA (muestra): " + (st ? WINDOW_LABEL[st.window] : "sin dato"),
      );
      if (st) lines.push("   " + st.nextClubMatch + " · " + st.travel + (st.alert ? " · ⚠ " + st.alert : ""));
    });
    if (!sample.length) lines.push("(Sin jugadores de muestra para estos filtros)");
    lines.push("");
    lines.push("Referencia real (sin carga ni agenda reales en Fase 1):");
    real.forEach((p) => {
      lines.push("- " + (REAL_PROFILES[p.id]?.headline ?? p.displayName) + " · " + events.filter((e) => e.playerId === p.id).length + " clips verificados");
    });
    lines.push("");
    lines.push("Notas del CT para la citación:");
    lines.push(notes.trim() ? notes.trim() : "(sin notas)");
    lines.push("");
    lines.push(SAMPLE_NOTICE);
    return lines.join("\n");
  }

  async function copy() {
    await copyText(buildText());
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2200);
  }

  return (
    <div className="pf-plantel-root flex flex-col gap-3.5">
      <style>{printCss("pf-plantel")}</style>
      <div className="flex items-end justify-between gap-3 flex-wrap">
        <div>
          <h1 className="text-[21px] font-bold tracking-tight">Seguimiento del plantel</h1>
          <p className="text-[11.5px] text-[#8A8A98] mt-1">Arqueros primero · minutos, carga, agenda y acceso directo a ficha, clips y comparador</p>
        </div>
        <div className="card px-3.5 py-2.5 flex items-center gap-3">
          <span className="text-[22px] font-extrabold text-[#C8FF3E] tabular-nums">{FIFA_WINDOW.daysLeft}</span>
          <span className="text-[11px] leading-tight">
            <b className="block">días a la {FIFA_WINDOW.label.toLowerCase()}</b>
            <span className="text-[#8A8A98]">{FIFA_WINDOW.note}</span>
          </span>
        </div>
      </div>

      {real.map((p) => (
        <div key={p.id} className="card p-4 flex items-center gap-4 flex-wrap border-[rgba(200,255,62,.45)]">
          <div className="w-11 h-11 rounded-[12px] grid place-items-center font-extrabold text-[#0E0E12] bg-[#C8FF3E]">{p.role === "equipo" ? "AR" : p.shirtNumber}</div>
          <div className="flex-1 min-w-[220px]">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="st lime">Partido real analizado</span>
              <b>{REAL_PROFILES[p.id]?.headline ?? p.displayName}</b>
            </div>
            <p className="text-[11px] text-[#8A8A98] mt-1">
              {(REAL_PROFILES[p.id]?.blocks ?? []).map((b) => b.title.split(" · ")[0]).join(" + ")} · {events.filter((e) => e.playerId === p.id).length} clips verificados · sin carga ni agenda reales en Fase 1
            </p>
          </div>
          <div className="flex gap-1.5 flex-wrap">
            <Link href={"/perfil?id=" + p.id} className="chip tag">Ficha</Link>
            <Link href={"/clips?players=" + p.id} className="chip tag">Clips</Link>
            {p.role === "arquero" ? <Link href="/comparador" className="chip tag">Comparador</Link> : null}
          </div>
        </div>
      ))}

      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex gap-1.5 flex-wrap">
          {ROLES.map((r) => (
            <button key={r.id} className={"chip" + (role === r.id ? " on" : "")} onClick={() => setRole(r.id)}>
              {r.label}
            </button>
          ))}
        </div>
        <span className="st lav">{SAMPLE_LABEL}</span>
      </div>

      <div className="card p-3 flex flex-col gap-2" data-testid="plantel-controls">
        <div className="flex gap-1.5 flex-wrap items-center" role="group" aria-label="Filtrar por estado o carga de muestra">
          <span className="text-[9.5px] tracking-[1.1px] text-[#6E6E7C] font-bold uppercase mr-1">Estado / carga</span>
          {STATUS_FILTERS.map((s) => (
            <button
              key={s.id}
              type="button"
              className={"chip" + (status === s.id ? " on" : "")}
              aria-pressed={status === s.id}
              data-status={s.id}
              onClick={() => setStatus(s.id)}
            >
              {s.label} · {countStatus(s.id)}
            </button>
          ))}
        </div>
        <div className="flex gap-1.5 flex-wrap items-center" role="group" aria-label="Ordenar">
          <span className="text-[9.5px] tracking-[1.1px] text-[#6E6E7C] font-bold uppercase mr-1">Ordenar</span>
          {SORTS.map((s) => (
            <button
              key={s.id}
              type="button"
              className={"chip" + (sort === s.id ? " on" : "")}
              aria-pressed={sort === s.id}
              data-sort={s.id}
              onClick={() => setSort(s.id)}
            >
              {s.label}
            </button>
          ))}
        </div>
        <p className="text-[10.5px] text-[#8A8A98]" data-testid="plantel-count">
          Mostrando {sample.length} de {byRole.length} jugadores de muestra ({roleLabel.toLowerCase()}) · {statusLabel} · orden: {sortLabel}
        </p>
        <p className="text-[10.5px] text-[#C9C3FF]" data-testid="plantel-sample-notice">{SAMPLE_NOTICE}</p>
      </div>

      <div className="card overflow-hidden" data-testid="plantel-list">
        <div className="hidden md:grid grid-cols-[1.4fr_0.9fr_1.1fr_1.3fr_1.4fr] gap-3 text-[9.5px] tracking-[1px] text-[#6E6E7C] font-bold px-3.5 py-2.5 border-b border-[#24242E]">
          <span>JUGADOR</span><span>MINUTOS · 6 P.</span><span>CARGA</span><span>FECHA FIFA</span><span>ACCESOS</span>
        </div>
        {sample.map((p) => {
          const st = statusOf(p);
          const pts = workload.filter((w) => w.playerId === p.id);
          const high = p.loadIndex >= HIGH_LOAD;
          return (
            <div key={p.id} data-player={p.id} className="grid md:grid-cols-[1.4fr_0.9fr_1.1fr_1.3fr_1.4fr] gap-3 items-center px-3.5 py-3 border-b border-[#20202A] last:border-0">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-[10px] grid place-items-center font-extrabold text-[#0E0E12] text-sm" style={{ background: p.role === "arquero" ? "#C8FF3E" : "#9E8CFF" }}>{p.shirtNumber}</div>
                <div>
                  <b className="block text-[13px]">{p.displayName}</b>
                  <span className="text-[10.5px] text-[#8A8A98]">{p.positionLabel} · genérico</span>
                </div>
              </div>
              <div>
                <b className="text-[13px] tabular-nums">{p.minutesLast6}&apos;</b>
                <div className="flex gap-[3px] mt-1 items-end h-4">
                  {pts.slice(-6).map((w) => (
                    <i key={w.matchId} className="block w-[6px] rounded-[2px] bg-[#9E8CFF]" style={{ height: Math.max(2, (w.minutes / 100) * 16) + "px" }} />
                  ))}
                </div>
              </div>
              <div>
                <span className={"st " + (high ? "amb" : "lime")}>{p.loadIndex.toString().replace(".", ",")} · {p.loadLabel}</span>
                {st?.alert ? <p className="text-[10px] text-[#FFC46B] mt-1">⚠ {st.alert}</p> : null}
              </div>
              <div className="text-[11px]">
                <b className={st?.window === "convocable" ? "text-[#C8FF3E]" : "text-[#FFC46B]"}>{st ? WINDOW_LABEL[st.window] : "—"}</b>
                <span className="block text-[10px] text-[#8A8A98]">{st?.nextClubMatch} · {st?.travel}</span>
              </div>
              <div className="flex gap-1.5 flex-wrap">
                <Link href={"/perfil?id=" + p.id} className="chip">Ficha</Link>
                <Link href={"/clips?players=" + p.id} className="chip">Clips</Link>
                {p.role === "arquero" ? <Link href="/comparador" className="chip">Comparar</Link> : null}
              </div>
            </div>
          );
        })}
        {sample.length === 0 ? (
          <p className="px-4 py-6 text-sm text-[#8A8A98]">
            {byRole.length === 0
              ? "No hay jugadores de muestra para ese puesto todavía. Se suman al integrar el plantel convocable (Fase 2)."
              : "Ningún jugador de muestra coincide con este filtro en la vista actual."}
          </p>
        ) : null}
      </div>

      <section className="card p-3.5 flex flex-col gap-2.5 border-l-[3px] border-l-[#C8FF3E]" data-testid="plantel-export">
        <div className="flex items-center gap-2 flex-wrap">
          <b className="text-[13px]">Resumen de citación para el CT</b>
          <span className="st lav">{SAMPLE_LABEL}</span>
        </div>
        <p className="text-[10.5px] text-[#C9C3FF]">{SAMPLE_NOTICE}</p>
        <label className="flex flex-col gap-1 text-[11.5px] font-semibold text-[#D7D7E0]">
          Notas del CT para la citación
          <textarea
            data-testid="plantel-notes"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={3}
            placeholder="Escribí acá las notas del CT. Se guardan solo en este navegador."
            className="w-full min-w-0 rounded-lg border border-[#343444] bg-[#12121A] px-2.5 py-2 text-[12.5px] font-normal text-white outline-none focus:border-[#C8FF3E]"
          />
        </label>
        <div className="flex gap-2 flex-wrap items-center">
          <button type="button" className={BTN_GHOST} onClick={copy} data-testid="plantel-copy">
            {copied ? "✓ Resumen copiado" : "Copiar resumen de citación"}
          </button>
          <button type="button" className={BTN_GHOST} onClick={() => window.print()} data-testid="plantel-print">
            Imprimir / PDF
          </button>
          <span className="text-[10.5px] text-[#6E6E7C]">Las notas quedan en este navegador; no se envían a ningún servidor. El resumen toma la vista filtrada y ordenada.</span>
        </div>
        <div className="pf-plantel-print-only" aria-hidden="true">
          {buildText()}
        </div>
      </section>
    </div>
  );
}
