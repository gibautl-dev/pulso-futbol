"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { DIBU_ID } from "@/data/real-brentford-chelsea";
import { REAL_PROFILES, realBlockForMatch } from "@/data/real-matches";
import { ARG_SET_PIECE_ID } from "@/data/real-arg-benin";
import { FIFA_WINDOW, SAMPLE_LABEL, SQUAD_STATUS, UPCOMING } from "@/data/sample-extra";
import { ACTION_SHORT } from "@/lib/catalog";
import { environment, eventById, events, isRealPlayer, originalTimecode, playerById, players, workload } from "@/lib/fixture";
import { matchAccent } from "@/lib/matchAccent";
import { PilaresPerfil } from "./PilaresPerfil";
import { FamiliaFilter, FichaExportBar, SampleClipList, clipsHref, playerClips, type FamiliaSel } from "./FichaArqueroTools";
import { FAMILIAS, familiaDe } from "@/lib/familias";
import { matchById, metrics } from "@/lib/fixture";
import type { EventClip, Player } from "@/lib/types";

function clipLine(ev: EventClip, withMatch: boolean) {
  const rep = ev.tags.includes("repeticion") ? " · repetición" : "";
  const m = withMatch ? (matchById(ev.matchId)?.label ?? ev.matchId) + " · " : "";
  return "· " + m + ev.matchClock + " · " + ev.title + " · " + ACTION_SHORT[ev.action] + rep + " · /player?id=" + ev.id;
}

function familiaLines(clips: EventClip[]) {
  return FAMILIAS.map((f) => f.label + ": " + clips.filter((c) => familiaDe(c) === f.id).length).filter((l) => !l.endsWith(": 0"));
}

/** Texto plano de la ficha. Real: solo partidos y clips reales verificados, sin métricas. Muestra: métricas ilustrativas. */
function buildFichaText(player: Player, notes: string): string {
  const clips = playerClips(player.id);
  const obs = ["", "Observaciones del entrenador de arqueros", notes.trim() ? notes.trim() : "(sin observaciones)"];
  if (isRealPlayer(player)) {
    const profile = REAL_PROFILES[player.id];
    const lines = [
      "Ficha · " + (profile?.headline ?? player.displayName),
      profile?.sub ?? "",
      "Partidos reales analizados · clips reales verificados. Sin métricas, puntajes, carga ni promedios: cada partido se cuenta por separado.",
    ];
    for (const block of profile?.blocks ?? []) {
      const me = clips.filter((c) => c.matchId === block.matchId);
      lines.push("", block.title, block.notice);
      for (const row of block.counts) lines.push("· " + row.label + ": " + row.eventIds.length + " (" + row.hint + ")");
      lines.push("Clips etiquetados (" + me.length + "):", ...me.map((ev) => clipLine(ev, false)));
    }
    lines.push("", "Clips por familia de acción (" + clips.length + " en total)", ...familiaLines(clips).map((l) => "· " + l));
    lines.push(...obs, "", "El criterio final es del cuerpo técnico.");
    return lines.join("\n");
  }
  const lines = [
    "Ficha · " + player.displayName + " · " + player.squad,
    SAMPLE_LABEL,
    "Jugador genérico de muestra · " + player.sampleClub + " · " + player.positionLabel,
  ];
  if (player.role === "arquero") {
    lines.push(
      "Disponibilidad (muestra): " + (player.availability === "disponible" ? "Disponible" : "A evaluar"),
      "Minutos últimos 6 partidos (muestra): " + player.minutesLast6 + "' · Carga: " + player.loadLabel + " (índice " + player.loadIndex.toString().replace(".", ",") + ")",
      "Distancia media (muestra): " + (player.distanceKm ? player.distanceKm + " km" : "—") + " · Sprints por partido (muestra): " + (player.sprintsPerMatch ?? "—"),
      "",
      "Métricas de muestra",
    );
    for (const m of metrics) {
      const v = m.values[player.id];
      if (v) lines.push("· " + m.label + " (" + m.window + "): " + v.label);
    }
  }
  lines.push("", "Clips de muestra (" + clips.length + ") por familia de acción", ...familiaLines(clips).map((l) => "· " + l));
  lines.push("", "Listado de clips de muestra", ...clips.map((ev) => clipLine(ev, true)));
  lines.push(...obs, "", "Datos de muestra ilustrativos; no describen a ningún jugador real. El criterio final es del cuerpo técnico.");
  return lines.join("\n");
}

function SourceSwitch({ currentId, isReal }: { currentId: string; isReal: boolean }) {
  const samplePlayers = players.filter((p) => p.source !== "real");
  return (
    <div className="flex flex-col gap-2">
      <div className="flex gap-1.5 flex-wrap items-center">
        <Link href={`/perfil?id=${DIBU_ID}`} className={`chip${isReal && currentId === DIBU_ID ? " on" : ""}`}>
          Real · Dibu Martínez
        </Link>
        <Link href={`/perfil?id=${ARG_SET_PIECE_ID}`} className={`chip${isReal && currentId === ARG_SET_PIECE_ID ? " on" : ""}`}>
          Real · ABP Argentina
        </Link>
        <Link href={`/perfil?id=${isReal ? "gk-1" : currentId}`} className={`chip${!isReal ? " on" : ""}`}>
          Fichas de muestra
        </Link>
        {!isReal ? <span className="st lav">{SAMPLE_LABEL}</span> : <span className="st lime">Partidos reales analizados</span>}
      </div>
      {!isReal ? (
        <div className="flex gap-1.5 flex-wrap">
          {samplePlayers.map((p) => (
            <Link key={p.id} href={`/perfil?id=${p.id}`} className={`chip${p.id === currentId ? " tag on" : ""}`}>
              {p.displayName}
            </Link>
          ))}
        </div>
      ) : null}
    </div>
  );
}

export function PerfilBoard() {
  const params = useSearchParams();
  const id = params.get("id") ?? DIBU_ID;
  const player = playerById(id) ?? playerById(DIBU_ID)!;
  const points = workload.filter((w) => w.playerId === player.id);
  const signals = environment.filter((s) => s.playerId === player.id);
  const clipCount = events.filter((e) => e.playerId === player.id).length;
  const [familiaState, setFamilia] = useState<{ id: string; f: FamiliaSel }>({ id, f: "todas" });
  const familia: FamiliaSel = familiaState.id === player.id ? familiaState.f : "todas";
  const maxMin = 120;
  const loadMax = 1.3;
  const status = SQUAD_STATUS.find((s) => s.playerId === player.id);
  const availClass = player.availability === "disponible" ? "lime" : "amb";

  if (isRealPlayer(player)) {
    const profile = REAL_PROFILES[player.id];
    return (
      <>
        <SourceSwitch currentId={player.id} isReal />
        <div className="flex items-center gap-3.5 flex-wrap">
          <div className="w-[52px] h-[52px] rounded-[14px] flex items-center justify-center text-[20px] font-extrabold text-[#0E0E12] bg-[#C8FF3E]">
            {player.role === "equipo" ? "AR" : player.shirtNumber}
          </div>
          <div className="flex-1 min-w-0">
            <h1 className="text-[19px] font-bold tracking-tight">{profile?.headline ?? player.displayName}</h1>
            <p className="text-[11.5px] text-[#8A8A98] mt-[3px]">{profile?.sub}</p>
          </div>
        </div>
        <p className="text-[10.5px] text-[#8A8A98]">Sin carga, agenda ni zonas reales en Fase 1 · esos bloques viven en las fichas de muestra. Cada partido se cuenta por separado.</p>
        {player.role !== "equipo" ? <PilaresPerfil playerId={player.id} nombre={profile?.headline ?? player.displayName} /> : null}
        <FamiliaFilter
          playerId={player.id}
          value={familia}
          onChange={(f) => setFamilia({ id: player.id, f })}
          sourceLabel="Clips reales verificados"
          sourceClass="lime"
        />

        {(profile?.blocks ?? []).map((block) => {
          const allMatchEvents = events
            .filter((e) => e.matchId === block.matchId && e.playerId === player.id)
            .sort((x, y) => x.matchClockSeconds - y.matchClockSeconds);
          const matchEvents = familia === "todas" ? allMatchEvents : allMatchEvents.filter((e) => familiaDe(e) === familia);
          const meta = realBlockForMatch(block.matchId);
          return (
            <div key={block.matchId} data-match={matchAccent(block.matchId)} className="card match-card overflow-hidden p-4 flex flex-col gap-2.5">
              <div className="match-head -mx-4 -mt-4 py-3 pr-4 mb-1 flex items-center gap-2.5 flex-wrap">
                <div className="pl-4 flex items-center gap-2.5 flex-wrap">
                  <span className="match-tag">Partido real</span>
                  <h2 className="match-name">{block.title.split(" · ")[0]}</h2>
                  <span className="match-date">{block.title.split(" · ")[1]}</span>
                  <span className="text-[11.5px] font-semibold text-[#C4C4CF]">{block.title.split(" · ").slice(2).join(" · ")}</span>
                </div>
              </div>
              <p className="text-[11px] text-[#C9C3FF] leading-relaxed">{block.notice}</p>
              <div className="grid gap-2.5 md:grid-cols-2 xl:grid-cols-5">
                {block.counts.map((row) => (
                  <div key={row.key} className="card p-3.5 flex flex-col gap-2">
                    <b className="text-[16px] leading-tight">{row.label}</b>
                    <span className="text-[10.5px] text-[#8A8A98]">{row.hint}</span>
                    <div className="flex flex-col gap-1 mt-auto">
                      {row.eventIds.map((eid) => {
                        const ev = eventById(eid);
                        if (!ev) return null;
                        return (
                          <Link key={eid} href={`/player?id=${eid}`} className="chip tag">
                            {ev.matchClock} · {ACTION_SHORT[ev.action]}
                          </Link>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
              <div className="card overflow-hidden">
                <div className="px-3.5 py-2.5 border-b border-[#24242E] flex items-center justify-between">
                  <h4 className="text-[13px] font-bold">
                    {matchEvents.length} clip{matchEvents.length === 1 ? "" : "s"}
                    {familia !== "todas" ? ` de ${allMatchEvents.length} · ${FAMILIAS.find((f) => f.id === familia)?.label}` : ""} · {meta?.short ?? block.matchId}
                  </h4>
                  <Link
                    href={clipsHref(player.id, familia === "todas" ? [] : matchEvents.length ? matchEvents : allMatchEvents) + `&match=${block.matchId}`}
                    className="text-[#C8FF3E] text-[11px] font-semibold"
                  >
                    Ver en la biblioteca →
                  </Link>
                </div>
                {matchEvents.length === 0 ? (
                  <p className="px-3.5 py-3 text-[11.5px] text-[#6E6E7C]">No hay clips de esta familia en este partido.</p>
                ) : null}
                {matchEvents.map((ev) => (
                  <Link
                    key={ev.id}
                    data-clip={ev.id}
                    data-familia={familiaDe(ev)}
                    href={`/player?id=${ev.id}`}
                    className="flex items-center gap-3 px-3.5 py-2.5 border-b border-[#20202A] last:border-0 hover:bg-white/2"
                  >
                    <span className="text-[12px] font-bold text-[#9E8CFF] tabular-nums w-11">{ev.matchClock}</span>
                    <span className="flex-1 min-w-0">
                      <span className="block text-[12.5px] font-semibold">{ev.title}</span>
                      <span className="block text-[10.5px] text-[#8A8A98]">
                        {ACTION_SHORT[ev.action]} · {ev.period}
                        {originalTimecode(ev) ? ` · video ${originalTimecode(ev)}` : ""}
                        {ev.tags.includes("repeticion") ? " · repetición" : ""}
                        {" · zona no etiquetada"}
                      </span>
                    </span>
                    <span className="text-[#C8FF3E] text-[12px] font-semibold">Abrir clip →</span>
                  </Link>
                ))}
              </div>
            </div>
          );
        })}
        <FichaExportBar
          playerId={player.id}
          buildText={(notes) => buildFichaText(player, notes)}
          sourceLabel="Partidos reales analizados · sin métricas"
          sourceClass="lime"
        />
      </>
    );
  }

  return (
    <>
      <SourceSwitch currentId={player.id} isReal={false} />
      <div className="flex items-center gap-3.5 flex-wrap">
        <div
          className="w-[52px] h-[52px] rounded-[14px] flex items-center justify-center text-[20px] font-extrabold text-[#C9C3FF]"
          style={{ background: "linear-gradient(135deg,#2A2440,#1C1C26)", border: "1px solid #3A3354" }}
        >
          {player.shirtNumber}
        </div>
        <div className="flex-1 min-w-0">
          <h1 className="text-[19px] font-bold tracking-tight">
            {player.displayName} · {player.squad}
          </h1>
          <p className="text-[11.5px] text-[#8A8A98] mt-[3px]">
            Jugador genérico de muestra · {player.sampleClub} · {player.positionLabel}
          </p>
        </div>
        <div className="flex gap-1.5 flex-wrap">
          <span className={`st ${availClass}`}>
            <i className="w-1.5 h-1.5 rounded-full" style={{ background: player.availability === "disponible" ? "#C8FF3E" : "#FFC46B" }} />
            {player.availability === "disponible" ? "Disponible" : "A evaluar"}
          </span>
          <span className="st lav">{player.minutesLast6} min · últimos 6 partidos</span>
          <span className={`st ${player.loadIndex >= 1.1 ? "amb" : "lime"}`}>Carga {player.loadLabel}</span>
        </div>
      </div>

      {player.role === "arquero" ? <PilaresPerfil playerId={player.id} nombre={player.displayName} /> : null}
      <FamiliaFilter playerId={player.id} value={familia} onChange={(f) => setFamilia({ id: player.id, f })} sourceLabel={SAMPLE_LABEL} sourceClass="lav" />
      <SampleClipList playerId={player.id} familia={familia} />

      <div className="grid gap-3.5 lg:grid-cols-[1.45fr_1fr] flex-1 min-h-0">
        <div className="card p-4 flex flex-col min-h-0">
          <div className="flex justify-between items-center flex-wrap gap-2">
            <h4 className="text-[13px] font-bold">Minutos y carga física · últimos 6 partidos</h4>
            <div className="flex gap-3 text-[10px] text-[#A9A9B6]">
              <span>
                <i className="inline-block w-2 h-2 rounded-[2px] mr-1.5 align-middle bg-[#9E8CFF]" />
                Minutos
              </span>
              <span>
                <i className="inline-block w-2 h-2 rounded-[2px] mr-1.5 align-middle bg-[#C8FF3E]" />
                Carga
              </span>
            </div>
          </div>
          <svg viewBox="0 0 440 220" className="w-full mt-3 flex-1 min-h-[180px]" preserveAspectRatio="xMidYMid meet">
            <g stroke="#24242E" strokeWidth="1">
              <line x1="34" x2="430" y1="190" y2="190" />
              <line x1="34" x2="430" y1="130" y2="130" />
              <line x1="34" x2="430" y1="70" y2="70" />
              <line x1="34" x2="430" y1="20" y2="20" />
            </g>
            <text x="28" y="194" fontSize="11" fill="#6E6E7C" textAnchor="end">0&apos;</text>
            <text x="28" y="134" fontSize="11" fill="#6E6E7C" textAnchor="end">40&apos;</text>
            <text x="28" y="74" fontSize="11" fill="#6E6E7C" textAnchor="end">80&apos;</text>
            <text x="28" y="24" fontSize="11" fill="#6E6E7C" textAnchor="end">120&apos;</text>
            {points.map((pt, i) => {
              const x = 47 + i * ((430 - 47) / Math.max(points.length, 1));
              const barH = (pt.minutes / maxMin) * 170;
              const y = 190 - barH;
              const loadY = 190 - (pt.loadValue / loadMax) * 170;
              return (
                <g key={pt.matchId}>
                  <rect x={x} y={y} width="40" height={barH} rx="7" fill="#9E8CFF" opacity={i === points.length - 1 ? 0.95 : 0.55} />
                  <text x={x + 20} y={y - 6} fontSize="11" fill="#C9C3FF" textAnchor="middle" fontWeight="700">
                    {pt.minutes}&apos;
                  </text>
                  <text x={x + 20} y="208" fontSize="11" fill="#8A8A98" textAnchor="middle">
                    P{i + 1}
                  </text>
                  <circle cx={x + 20} cy={loadY} r="4.5" fill="#0E0E12" stroke="#C8FF3E" strokeWidth="2.2" />
                </g>
              );
            })}
            <polyline
              fill="none"
              stroke="#C8FF3E"
              strokeWidth="2.8"
              points={points
                .map((pt, i) => {
                  const x = 47 + i * ((430 - 47) / Math.max(points.length, 1)) + 20;
                  const loadY = 190 - (pt.loadValue / loadMax) * 170;
                  return `${x},${loadY}`;
                })
                .join(" ")}
            />
          </svg>
          <div className="flex gap-2.5 mt-3">
            <div className="flex-1 border border-[#24242E] rounded-[9px] px-2.5 py-2 bg-[#121218]">
              <span className="text-[9.5px] text-[#8A8A98]">Distancia media</span>
              <b className="block text-[15px] mt-0.5">{player.distanceKm ?? "—"}{player.distanceKm ? " km" : ""}</b>
            </div>
            <div className="flex-1 border border-[#24242E] rounded-[9px] px-2.5 py-2 bg-[#121218]">
              <span className="text-[9.5px] text-[#8A8A98]">Sprints por partido</span>
              <b className="block text-[15px] mt-0.5">{player.sprintsPerMatch ?? "—"}</b>
            </div>
            <div className="flex-1 border border-[#24242E] rounded-[9px] px-2.5 py-2 bg-[#121218]">
              <span className="text-[9.5px] text-[#8A8A98]">Índice de carga</span>
              <b className="block text-[15px] mt-0.5" style={{ color: player.loadIndex >= 1.1 ? "#FFC46B" : "#C8FF3E" }}>
                {player.loadIndex.toString().replace(".", ",")} · {player.loadLabel}
              </b>
            </div>
          </div>
        </div>

        <div className="card p-4 flex flex-col gap-3">
          <div className="flex justify-between items-center flex-wrap gap-2">
            <h4 className="text-[13px] font-bold">Entorno y agenda</h4>
            <span className="st lav">{SAMPLE_LABEL}</span>
          </div>
          <div className="flex items-center gap-3 border border-[#24242E] rounded-[10px] px-3 py-2.5 bg-[#121218]">
            <span className="text-[22px] font-extrabold text-[#C8FF3E] tabular-nums">{FIFA_WINDOW.daysLeft}</span>
            <span className="text-[11px] leading-tight">
              <b className="block">{FIFA_WINDOW.label}</b>
              <span className="text-[#8A8A98]">{FIFA_WINDOW.note}</span>
            </span>
          </div>
          {status?.alert ? (
            <div className="rounded-[10px] px-3 py-2.5 border border-[#FFC46B]/40 bg-[rgba(255,196,107,.08)]">
              <span className="text-[10px] font-bold tracking-wide text-[#FFC46B]">ALERTA</span>
              <p className="text-[12px] text-[#FFC46B] mt-0.5">⚠ {status.alert}</p>
              <p className="text-[10.5px] text-[#8A8A98] mt-1">{status.nextClubMatch} · {status.travel}</p>
            </div>
          ) : status ? (
            <p className="text-[11px] text-[#8A8A98]">{status.nextClubMatch} · {status.travel}</p>
          ) : null}
          <div>
            <span className="text-[9.5px] tracking-[1.1px] text-[#6E6E7C] font-bold">CALENDARIO PRÓXIMO (MUESTRA)</span>
            {UPCOMING.map((item) => (
              <div key={item.what} className="flex gap-2.5 py-2 border-b border-[#22222C]">
                <div className="w-7 h-7 rounded-lg flex-none grid place-items-center bg-[#121218] border border-[#2A2A35] text-[11px] text-[#C8FF3E]">
                  {item.kind === "calendario" ? "📅" : "✈"}
                </div>
                <div>
                  <div className="text-[11.8px] font-semibold leading-snug">{item.what}</div>
                  <div className="text-[10px] text-[#8A8A98] mt-0.5">{item.when}</div>
                </div>
              </div>
            ))}
          </div>
          <div>
            <span className="text-[9.5px] tracking-[1.1px] text-[#6E6E7C] font-bold">ÚLTIMOS 14 DÍAS</span>
            {signals.map((s) => (
              <div key={s.title} className="flex gap-2.5 py-2.5 border-b border-[#22222C] last:border-0">
                <div className="w-7 h-7 rounded-lg flex-none grid place-items-center bg-[#121218] border border-[#2A2A35] text-[11px] text-[#C8FF3E]">
                  {s.kind === "calendario" ? "📅" : s.kind === "agenda" ? "✈" : s.kind === "medios" ? "☰" : s.kind === "medico" ? "♥" : "●"}
                </div>
                <div>
                  <div className="text-[11.8px] font-semibold leading-snug">{s.title}</div>
                  <div className="text-[10px] text-[#8A8A98] mt-0.5">{s.subtitle}</div>
                </div>
              </div>
            ))}
          </div>
          <Link href={`/clips?players=${player.id}`} className="cta self-start">
            Ver {clipCount} clips de {player.displayName} →
          </Link>
        </div>
      </div>
      <FichaExportBar playerId={player.id} buildText={(notes) => buildFichaText(player, notes)} sourceLabel={SAMPLE_LABEL} sourceClass="lav" />
    </>
  );
}
