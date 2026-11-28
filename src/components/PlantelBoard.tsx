"use client";

import Link from "next/link";
import { useState } from "react";
import { FIFA_WINDOW, SAMPLE_LABEL, SQUAD_STATUS } from "@/data/sample-extra";
import { events, players, workload } from "@/lib/fixture";
import { REAL_PROFILES } from "@/data/real-matches";
import type { PlayerRole } from "@/lib/types";

const ROLES: { id: PlayerRole | "all"; label: string }[] = [
  { id: "arquero", label: "Arqueros" },
  { id: "all", label: "Todo el plantel" },
  { id: "defensor", label: "Defensores" },
  { id: "volante", label: "Volantes" },
  { id: "delantero", label: "Delanteros" },
];

const WINDOW_LABEL = { convocable: "Convocable", a_evaluar: "A evaluar", no_disponible: "No disponible" } as const;

export function PlantelBoard() {
  const [role, setRole] = useState<PlayerRole | "all">("arquero");
  const real = players.filter((p) => p.source === "real");
  const sample = players
    .filter((p) => p.source !== "real")
    .filter((p) => role === "all" || p.role === role)
    .sort((a, b) => (a.role === "arquero" ? -1 : 0) - (b.role === "arquero" ? -1 : 0));

  return (
    <>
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
            <Link href={`/perfil?id=${p.id}`} className="chip tag">Ficha</Link>
            <Link href={`/clips?players=${p.id}`} className="chip tag">Clips</Link>
            {p.role === "arquero" ? <Link href="/comparador" className="chip tag">Comparador</Link> : null}
          </div>
        </div>
      ))}

      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex gap-1.5 flex-wrap">
          {ROLES.map((r) => (
            <button key={r.id} className={`chip${role === r.id ? " on" : ""}`} onClick={() => setRole(r.id)}>
              {r.label}
            </button>
          ))}
        </div>
        <span className="st lav">{SAMPLE_LABEL}</span>
      </div>

      <div className="card overflow-hidden">
        <div className="hidden md:grid grid-cols-[1.4fr_0.9fr_1.1fr_1.3fr_1.4fr] gap-3 text-[9.5px] tracking-[1px] text-[#6E6E7C] font-bold px-3.5 py-2.5 border-b border-[#24242E]">
          <span>JUGADOR</span><span>MINUTOS · 6 P.</span><span>CARGA</span><span>FECHA FIFA</span><span>ACCESOS</span>
        </div>
        {sample.map((p) => {
          const st = SQUAD_STATUS.find((s) => s.playerId === p.id);
          const pts = workload.filter((w) => w.playerId === p.id);
          const high = p.loadIndex >= 1.1;
          return (
            <div key={p.id} className="grid md:grid-cols-[1.4fr_0.9fr_1.1fr_1.3fr_1.4fr] gap-3 items-center px-3.5 py-3 border-b border-[#20202A] last:border-0">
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
                    <i key={w.matchId} className="block w-[6px] rounded-[2px] bg-[#9E8CFF]" style={{ height: `${Math.max(2, (w.minutes / 100) * 16)}px` }} />
                  ))}
                </div>
              </div>
              <div>
                <span className={`st ${high ? "amb" : "lime"}`}>{p.loadIndex.toString().replace(".", ",")} · {p.loadLabel}</span>
                {st?.alert ? <p className="text-[10px] text-[#FFC46B] mt-1">⚠ {st.alert}</p> : null}
              </div>
              <div className="text-[11px]">
                <b className={st?.window === "convocable" ? "text-[#C8FF3E]" : "text-[#FFC46B]"}>{st ? WINDOW_LABEL[st.window] : "—"}</b>
                <span className="block text-[10px] text-[#8A8A98]">{st?.nextClubMatch} · {st?.travel}</span>
              </div>
              <div className="flex gap-1.5 flex-wrap">
                <Link href={`/perfil?id=${p.id}`} className="chip">Ficha</Link>
                <Link href={`/clips?players=${p.id}`} className="chip">Clips</Link>
                {p.role === "arquero" ? <Link href="/comparador" className="chip">Comparar</Link> : null}
              </div>
            </div>
          );
        })}
        {sample.length === 0 ? (
          <p className="px-4 py-6 text-sm text-[#8A8A98]">No hay jugadores de muestra para ese puesto todavía. Se suman al integrar el plantel convocable (Fase 2).</p>
        ) : null}
      </div>
    </>
  );
}
