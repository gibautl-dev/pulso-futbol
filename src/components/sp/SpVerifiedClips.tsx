"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  getEventPhaseForReference,
  getEventPhaseTimestamps,
  getReferenceLabel,
  listAllTeamsFromEvents,
  pilotDeepLink,
  pilotThumbUrl,
  type PilotEvent,
  type PilotPhase,
} from "@/lib/pelota-parada/piloto-domain";

function fmtSec(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(m).padStart(2, "0")}:${String(rem).padStart(2, "0")}`;
}

const SELECT_CLS =
  "bg-[#0e0e12] border border-[#2a2a35] rounded-md px-2.5 py-1.5 text-[12px] text-[#ededf2] focus:outline-none focus:border-[#c8ff3e88]";

export function SpVerifiedClips({
  title,
  subtitle,
  badge = "Video verificado · privado",
  events,
  fixedReferenceTeam,
  allowFilters = false,
  note,
  emptyTitle,
  emptyText,
  testId = "sp-verified-section",
}: {
  title: string;
  subtitle: string;
  badge?: string;
  events: PilotEvent[];
  fixedReferenceTeam?: string;
  allowFilters?: boolean;
  note?: string;
  emptyTitle?: string;
  emptyText?: string;
  testId?: string;
}) {
  const [tipo, setTipo] = useState<string>("");
  const [refTeam, setRefTeam] = useState<string>(fixedReferenceTeam ?? "");
  const [fase, setFase] = useState<"" | PilotPhase>("");

  const effectiveRef = fixedReferenceTeam ?? refTeam;

  const teamOptions = useMemo(() => listAllTeamsFromEvents(events), [events]);
  const tipoOptions = useMemo(
    () => Array.from(new Set(events.map((e) => e.tipo))),
    [events],
  );

  const filtered = useMemo(() => {
    return events.filter((e) => {
      if (tipo && e.tipo !== tipo) return false;
      const p = getEventPhaseForReference(e, effectiveRef);
      if (p === null) return false;
      if (fase && p !== fase) return false;
      return true;
    });
  }, [events, tipo, effectiveRef, fase]);

  return (
    <section className="card p-4 flex flex-col gap-3" data-testid={testId}>
      <div className="flex items-start justify-between gap-2 flex-wrap">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <h3 className="text-[14.5px] font-bold text-[#ffffff]">{title}</h3>
            <span className="st lime">{badge}</span>
          </div>
          <p className="text-[11.5px] text-[#8A8A98] mt-0.5">{subtitle}</p>
        </div>
        {events.length > 0 && (
          <Link
            href={pilotDeepLink({ ref: effectiveRef || undefined })}
            className="text-[11.5px] text-[#c8ff3e] hover:underline font-medium shrink-0"
          >
            Abrir en visor completo →
          </Link>
        )}
      </div>

      {note && (
        <div className="rounded-md border border-[#ffc46b44] bg-[#ffc46b0e] px-3 py-2 text-[11px] text-[#ffc46b]">
          {note}
        </div>
      )}

      {allowFilters && events.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 pt-0.5">
          <select
            aria-label="Tipo de jugada verificada"
            className={SELECT_CLS}
            value={tipo}
            onChange={(e) => setTipo(e.target.value)}
            data-testid={testId + "-tipo"}
          >
            <option value="">Todos los tipos</option>
            {tipoOptions.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>

          {!fixedReferenceTeam && (
            <select
              aria-label="Equipo de referencia"
              className={SELECT_CLS}
              value={refTeam}
              onChange={(e) => setRefTeam(e.target.value)}
              data-testid={testId + "-ref"}
            >
              <option value="">Equipo de referencia: por partido</option>
              {teamOptions.map((t) => (
                <option key={t} value={t}>
                  Referencia: {t}
                </option>
              ))}
            </select>
          )}

          <select
            aria-label="Ejecución o defensa"
            className={SELECT_CLS}
            value={fase}
            onChange={(e) => setFase(e.target.value as "" | PilotPhase)}
            data-testid={testId + "-fase"}
          >
            <option value="">Ejecución y defensa</option>
            <option value="ataque">Ejecución (Ataque)</option>
            <option value="defensa">Defensa</option>
          </select>

          <span className="text-[11px] text-[#8A8A98] ml-auto">
            {filtered.length} de {events.length} {events.length === 1 ? "jugada" : "jugadas"}
          </span>
        </div>
      )}

      {filtered.length === 0 ? (
        <div
          className="rounded-lg border border-dashed border-[#323244] bg-[#0e0e12] p-4 flex flex-col gap-1"
          data-testid={testId + "-empty"}
        >
          <span className="text-[12.5px] font-semibold text-[#ededf2]">
            {emptyTitle ?? "Sin jugadas verificadas para este criterio"}
          </span>
          <p className="text-[11.5px] text-[#8A8A98]">
            {emptyText ??
              "Todavía no hay clips verificados cargados para este filtro. Cuando llegue material autorizado, se incorpora por importación incremental."}
          </p>
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((ev) => {
            const phase = getEventPhaseForReference(ev, effectiveRef) ?? ev.fase;
            const refLabel = getReferenceLabel(ev, effectiveRef);
            const ts = getEventPhaseTimestamps(ev);
            return (
              <article
                key={ev.event_code}
                className="rounded-lg border border-[#262634] bg-[#0e0e12] overflow-hidden flex flex-col hover:border-[#c8ff3e55] transition-colors"
                data-testid={`verified-card-${ev.event_code}`}
              >
                <Link
                  href={pilotDeepLink({ play: ev.event_code, phase: "exec", ref: effectiveRef || undefined })}
                  className="relative block aspect-video bg-black overflow-hidden group"
                >
                  <img
                    src={pilotThumbUrl(ev.event_code)}
                    alt={`${ev.event_code} · ${ev.titulo}`}
                    loading="lazy"
                    data-testid={`verified-thumb-${ev.event_code}`}
                    className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform"
                  />
                  <span className="absolute top-2 left-2 font-mono text-[11px] font-bold px-1.5 py-0.5 rounded bg-[#0b0b10cc] text-[#c8ff3e] border border-[#c8ff3e55]">
                    {ev.event_code}
                  </span>
                  <span
                    className={
                      "absolute top-2 right-2 text-[10px] font-semibold px-1.5 py-0.5 rounded " +
                      (phase === "ataque"
                        ? "bg-[#7c6bffdd] text-[#ffffff]"
                        : "bg-[#ffc46bdd] text-[#111116]")
                    }
                  >
                    {phase === "ataque" ? `Ejecución · ${refLabel}` : `Defensa · ${refLabel}`}
                  </span>
                  <span className="absolute bottom-2 right-2 text-[10px] font-mono px-1.5 py-0.5 rounded bg-[#0b0b10cc] text-[#ededf2]">
                    {ev.periodo}T · {ev.tipo}
                  </span>
                </Link>

                <div className="p-3 flex flex-col gap-2 flex-1">
                  <div>
                    <Link
                      href={pilotDeepLink({ play: ev.event_code, phase: "exec", ref: effectiveRef || undefined })}
                      className="text-[13px] font-bold text-[#ffffff] hover:text-[#c8ff3e] line-clamp-1"
                    >
                      {ev.titulo}
                    </Link>
                    <p className="text-[11px] text-[#8A8A98] mt-0.5">
                      {ev.partido} · Ejecuta: <b className="text-[#C4C4CF]">{ev.equipo_ejecutante}</b>
                    </p>
                  </div>

                  {ev.clave && (
                    <p className="text-[11px] text-[#B8B8C6] line-clamp-2">{ev.clave}</p>
                  )}

                  <div className="mt-auto pt-2 border-t border-[#20202b] flex items-center gap-1.5 flex-wrap">
                    <Link
                      href={pilotDeepLink({ play: ev.event_code, phase: "prep", ref: effectiveRef || undefined })}
                      className="text-[10.5px] px-2 py-1 rounded border border-[#2c2c3a] bg-[#15151e] hover:border-[#c8ff3e66] text-[#d8d8e4]"
                    >
                      Prep {fmtSec(ts.prep_s)}
                    </Link>
                    <Link
                      href={pilotDeepLink({ play: ev.event_code, phase: "exec", ref: effectiveRef || undefined })}
                      className="text-[10.5px] px-2 py-1 rounded border border-[#c8ff3e55] bg-[#c8ff3e14] hover:bg-[#c8ff3e24] text-[#c8ff3e] font-semibold"
                    >
                      Ejec {fmtSec(ts.exec_s)}
                    </Link>
                    <Link
                      href={pilotDeepLink({ play: ev.event_code, phase: "resol", ref: effectiveRef || undefined })}
                      className="text-[10.5px] px-2 py-1 rounded border border-[#2c2c3a] bg-[#15151e] hover:border-[#c8ff3e66] text-[#d8d8e4]"
                    >
                      Resol {fmtSec(ts.resol_s)}
                    </Link>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
