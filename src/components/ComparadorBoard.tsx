"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { DIBU_ID } from "@/data/real-brentford-chelsea";
import { REAL_PROFILES } from "@/data/real-matches";
import { SAMPLE_LABEL } from "@/data/sample-extra";
import { ACTION_SHORT } from "@/lib/catalog";
import { eventById, events, isRealEvent, matchById, metrics, playerById } from "@/lib/fixture";
import type { ActionKey, EventClip, Player } from "@/lib/types";
import { matchAccent } from "@/lib/matchAccent";

const SAMPLE_KEEPERS = ["gk-1", "gk-12"];
const KEEPER_OPTIONS = [...SAMPLE_KEEPERS, DIBU_ID];

type Dimension = {
  key: string;
  label: string;
  window: string;
  actions: ActionKey[] | null;
  metricKey?: string;
  clipCount?: boolean;
};

const DIMENSIONS: Dimension[] = [
  { key: "atajadas_pp", label: "Acciones ante remates por partido", window: "últimos 6 partidos", actions: ["atajada_primer_palo", "atajada_mano_cambiada", "atajada_mano_a_mano"], metricKey: "atajadas_pp" },
  { key: "mano_a_mano", label: "Duelos (1 vs 1) resueltos", window: "total del período", actions: ["atajada_mano_a_mano"], metricKey: "mano_a_mano" },
  { key: "salidas_aereas", label: "Centros aéreos resueltos", window: "% sobre intentos", actions: ["salida_aerea", "salida_pies"], metricKey: "salidas_aereas" },
  { key: "distribucion", label: "Juego con los pies · pases largos precisos", window: "% de pases largos", actions: ["distribucion_presion"], metricKey: "distribucion" },
  { key: "penales", label: "ABP · penales atajados", window: "total del período", actions: ["penal"], metricKey: "penales" },
  {
    key: "abp_def",
    label: "Pelota parada defensiva · clips etiquetados",
    window: "conteo de clips, no es una métrica de rendimiento",
    actions: [
      "corner_contra_cerrado",
      "corner_contra_abierto",
      "corner_contra_corto",
      "corner_contra_primer_palo",
      "corner_contra_segundo_palo",
      "marca_zona",
      "tiro_libre_lateral",
      "tiro_libre_frontal",
    ],
    clipCount: true,
  },
  { key: "minutos", label: "Minutos jugados y carga (pilar físico)", window: "minutos · carga", actions: null, metricKey: "minutos" },
];

function isSampleKeeper(id: string) {
  return SAMPLE_KEEPERS.includes(id);
}

function keeperName(p: Player) {
  return p.id === DIBU_ID ? "Emiliano “Dibu” Martínez" : p.displayName;
}

function keeperClips(playerId: string, actions: ActionKey[] | null): EventClip[] {
  if (!actions) return [];
  return events
    .filter((e) => e.playerId === playerId && actions.includes(e.action) && !e.tags.includes("repeticion"))
    .sort((a, b) => a.matchId.localeCompare(b.matchId) || a.matchClockSeconds - b.matchClockSeconds);
}

function clipsHref(ids: string[], actions: ActionKey[] | null) {
  const sp = new URLSearchParams();
  sp.set("players", ids.join(","));
  if (actions) sp.set("actions", actions.join(","));
  return `/clips?${sp.toString()}`;
}

function metricValue(metricKey: string | undefined, playerId: string) {
  if (!metricKey || !isSampleKeeper(playerId)) return null;
  const m = metrics.find((x) => x.key === metricKey);
  return m?.values[playerId] ?? null;
}

type Side = {
  player: Player;
  real: boolean;
  metric: { label: string; numeric: number } | null;
  clips: EventClip[];
};

type DiffRow = {
  dim: Dimension;
  a: Side;
  b: Side;
  comparable: boolean;
  gapText: string;
  score: number;
};

function buildRows(leftId: string, rightId: string): DiffRow[] {
  const a = playerById(leftId)!;
  const b = playerById(rightId)!;
  const rows = DIMENSIONS.map((dim) => {
    const sideA: Side = { player: a, real: !isSampleKeeper(a.id), metric: metricValue(dim.metricKey, a.id), clips: keeperClips(a.id, dim.actions) };
    const sideB: Side = { player: b, real: !isSampleKeeper(b.id), metric: metricValue(dim.metricKey, b.id), clips: keeperClips(b.id, dim.actions) };
    const comparable = Boolean(sideA.metric && sideB.metric);
    let gapText = "";
    let score = 0;
    if (comparable && sideA.metric && sideB.metric) {
      const va = sideA.metric.numeric;
      const vb = sideB.metric.numeric;
      const diff = Math.abs(va - vb);
      score = diff / Math.max(va, vb, 1);
      if (diff === 0) gapText = "Sin diferencia en la muestra";
      else {
        const leader = va > vb ? a : b;
        const unit = sideA.metric.label.includes("%") ? " puntos porcentuales" : sideA.metric.label.includes("'") ? " min" : "";
        const d = Number.isInteger(diff) ? String(diff) : diff.toFixed(1).replace(".", ",");
        gapText = `${keeperName(leader)} arriba por ${d}${unit} (muestra)`;
      }
    } else if (dim.clipCount) {
      gapText = `Clips etiquetados: ${sideA.clips.length} vs ${sideB.clips.length} · no comparable como rendimiento`;
      score = 0;
    } else if (!dim.actions) {
      gapText = "Sin minutos ni carga comparables para el arquero real";
    } else {
      gapText = "No se comparan cifras: el arquero real solo tiene conteos de clips verificados";
    }
    return { dim, a: sideA, b: sideB, comparable, gapText, score };
  });
  return rows.sort((x, y) => y.score - x.score);
}

function sideText(side: Side, dim: Dimension) {
  if (side.metric) return `${side.metric.label}`;
  if (!dim.actions) return side.real ? `${side.player.minutesLast6} min · ${side.player.loadLabel} (partidos reales analizados)` : "—";
  const n = side.clips.length;
  if (side.real) return `${n} clip${n === 1 ? "" : "s"} real${n === 1 ? "" : "es"}`;
  return `${n} clip${n === 1 ? "" : "s"} de muestra`;
}

function clipLine(ev: EventClip) {
  const match = matchById(ev.matchId)?.label ?? ev.matchId;
  return `${ev.matchClock} · ${ev.title} · ${match} · ${isRealEvent(ev) ? "clip real" : "clip de muestra"} · /player?id=${ev.id}`;
}

export function ComparadorBoard() {
  const [leftId, setLeftId] = useState("gk-1");
  const [rightId, setRightId] = useState("gk-12");
  const [copied, setCopied] = useState(false);
  const a = playerById(leftId)!;
  const b = playerById(rightId)!;
  const bothSample = isSampleKeeper(leftId) && isSampleKeeper(rightId);
  const rows = useMemo(() => buildRows(leftId, rightId), [leftId, rightId]);
  const topRows = rows.filter((r) => r.dim.actions).slice(0, 4);

  const maxFor = (key: string) => {
    const m = metrics.find((x) => x.key === key)!;
    return Math.max(m.values[leftId]?.numeric ?? 0, m.values[rightId]?.numeric ?? 0, 1);
  };

  const summaryText = useMemo(() => {
    const lines = [
      `Comparativo de arqueros · ${keeperName(a)} vs ${keeperName(b)}`,
      bothSample ? SAMPLE_LABEL + " · no son estadísticas reales" : "Incluye al arquero real (clips verificados) y datos de muestra: no se comparan cifras entre fuentes distintas.",
      "El criterio y la decisión final son del cuerpo técnico.",
      "",
      "Métricas y dimensiones",
      ...rows.map((r) => `· ${r.dim.label}: ${keeperName(a)} ${sideText(r.a, r.dim)} | ${keeperName(b)} ${sideText(r.b, r.dim)} · ${r.gapText}`),
      "",
      "Qué explica la diferencia (en video)",
    ];
    for (const r of topRows) {
      lines.push(`[${r.dim.label}] ${r.gapText}`);
      for (const side of [r.a, r.b]) {
        if (!side.clips.length) lines.push(`  ${keeperName(side.player)}: sin clips cargados para esta dimensión`);
        for (const ev of side.clips.slice(0, 4)) lines.push(`  ${keeperName(side.player)} · ${clipLine(ev)}`);
      }
    }
    return lines.join("\n");
  }, [a, b, bothSample, rows, topRows]);

  async function copySummary() {
    try {
      await navigator.clipboard.writeText(summaryText);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = summaryText;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      ta.remove();
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2200);
  }

  function swap() {
    setLeftId(rightId);
    setRightId(leftId);
  }

  const selectCls =
    "min-w-0 rounded-lg border border-[#343444] bg-[#12121A] px-2.5 py-2 text-[12.5px] text-white outline-none focus:border-[#C8FF3E]";
  const btnGhost =
    "px-3 py-2 rounded-lg text-[12px] font-semibold border border-[#38384C] bg-[#222230] text-white hover:border-[#C8FF3E] transition-colors";

  return (
    <div className="cmp-root flex flex-col gap-3.5">
      <style>{`
        .cmp-print-only { display: none; }
        @media print {
          body { background: #fff !important; }
          body *:not(:has(.cmp-print-only)):not(.cmp-print-only):not(.cmp-print-only *) { display: none !important; }
          .cmp-root .cmp-print-only, .cmp-root .cmp-print-only * { visibility: visible !important; }
          .cmp-root .cmp-print-only { display: block !important; position: absolute; left: 0; top: 0; width: 100%; color: #111 !important; font-size: 11pt; }
          .cmp-root .cmp-print-only table { width: 100%; border-collapse: collapse; margin-top: 10px; }
          .cmp-root .cmp-print-only th, .cmp-root .cmp-print-only td { border: 1px solid #999; padding: 5px; text-align: left; vertical-align: top; color: #111 !important; }
        }
      `}</style>

      <div className="flex flex-col gap-1.5">
        <h1 className="text-[21px] font-bold tracking-tight">Comparador de arqueros</h1>
        <p className="text-[12px] text-[#DADAE3] leading-relaxed max-w-[900px]">
          <span className="st lime mr-2">Real</span>
          El arquero real analizado es <b>Dibu (Emiliano Martínez)</b>, a partir de clips etiquetados de partidos reales: cada conteo lleva al clip que lo explica.
        </p>
        <p className="text-[12px] text-[#8A8A98] leading-relaxed max-w-[900px]">
          <span className="st lav mr-2">Muestra</span>
          La comparación lado a lado más abajo usa arqueros genéricos y métricas ilustrativas: es de muestra, no son estadísticas reales. Si elegís al Dibu real, se muestran sus clips verificados sin comparar cifras con la muestra.
        </p>
      </div>

      {REAL_PROFILES[DIBU_ID].blocks.map((block) => {
        const blockEvents = events.filter((e) => e.matchId === block.matchId && e.playerId === DIBU_ID);
        return (
          <div key={block.matchId} data-match={matchAccent(block.matchId)} className="card match-card overflow-hidden p-4 flex flex-col gap-3">
            <div className="match-head -mx-4 -mt-4 py-3.5 pr-4 flex items-start justify-between gap-3 flex-wrap">
              <div className="pl-4">
                <div className="flex items-center gap-2.5 flex-wrap">
                  <span className="match-tag">Partido real analizado</span>
                  <h2 className="match-name">{block.title.split(" · ")[0]}</h2>
                  {block.title.split(" · ")[1] && /\d{4}/.test(block.title.split(" · ")[1]) ? (
                    <span className="match-date">{block.title.split(" · ")[1]}</span>
                  ) : null}
                  <span className="text-[11.5px] font-semibold text-[#C4C4CF]">
                    Emiliano “Dibu” Martínez
                    {block.title.split(" · ").slice(2).length ? ` · ${block.title.split(" · ").slice(2).join(" · ")}` : ""}
                  </span>
                </div>
                <p className="text-[11px] text-[#C9C3FF] mt-1 leading-relaxed">{block.notice}</p>
              </div>
              <Link href={`/perfil?id=${DIBU_ID}`} className="cta">
                Ver ficha real →
              </Link>
            </div>
            <div className="grid gap-2.5 md:grid-cols-2 xl:grid-cols-5">
              {block.counts.map((row) => (
                <div key={row.key} className="border border-[#24242E] rounded-[10px] p-3 bg-[#121218] flex flex-col gap-2">
                  <b className="text-[14px] leading-tight">{row.label}</b>
                  <span className="text-[10px] text-[#8A8A98]">{row.hint}</span>
                  <div className="flex flex-col gap-1 mt-auto">
                    {row.eventIds.map((eid) => {
                      const ev = eventById(eid);
                      if (!ev) return null;
                      return (
                        <Link key={eid} href={`/player?id=${eid}`} className="chip tag match-chip">
                          {ev.matchClock} · {ACTION_SHORT[ev.action]}
                        </Link>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {blockEvents.map((ev) => (
                <Link key={ev.id} href={`/player?id=${ev.id}`} className="chip match-chip">
                  {ev.matchClock} · {ev.title}
                </Link>
              ))}
            </div>
          </div>
        );
      })}

      <div className="flex items-end justify-between gap-3 flex-wrap">
        <div>
          <h2 className="text-[16px] font-bold">
            Comparación lado a lado · {keeperName(a)} vs {keeperName(b)}
          </h2>
          <p className="text-[11px] text-[#8A8A98] mt-1">
            {bothSample
              ? "Jugadores genéricos y métricas ilustrativas. No son estadísticas reales ni se mezclan con los partidos reales de Dibu."
              : "El arquero real se muestra con sus clips verificados por dimensión. No se le asignan métricas de muestra ni se comparan cifras entre fuentes distintas."}
          </p>
        </div>
        <span className={bothSample ? "st lav" : "st lime"}>{bothSample ? "Datos de muestra" : "Real + muestra · sin mezclar cifras"}</span>
      </div>

      <div className="card p-3 flex flex-wrap items-end gap-3" data-testid="cmp-picker">
        <label className="flex flex-col gap-1 text-[11px] text-[#8A8A98] min-w-0">
          Arquero A
          <select data-testid="cmp-left" className={selectCls} value={leftId} onChange={(e) => setLeftId(e.target.value)}>
            {KEEPER_OPTIONS.map((id) => (
              <option key={id} value={id} disabled={id === rightId}>
                {keeperName(playerById(id)!)}
                {id === DIBU_ID ? " · real" : " · muestra"}
              </option>
            ))}
          </select>
        </label>
        <button type="button" className={btnGhost} onClick={swap} data-testid="cmp-swap">
          ⇄ Invertir
        </button>
        <label className="flex flex-col gap-1 text-[11px] text-[#8A8A98] min-w-0">
          Arquero B
          <select data-testid="cmp-right" className={selectCls} value={rightId} onChange={(e) => setRightId(e.target.value)}>
            {KEEPER_OPTIONS.map((id) => (
              <option key={id} value={id} disabled={id === leftId}>
                {keeperName(playerById(id)!)}
                {id === DIBU_ID ? " · real" : " · muestra"}
              </option>
            ))}
          </select>
        </label>
        <div className="flex gap-2 flex-wrap ml-auto">
          <button type="button" className={btnGhost} onClick={copySummary} data-testid="cmp-copy">
            {copied ? "✓ Comparativo copiado" : "Copiar comparativo"}
          </button>
          <button type="button" className={btnGhost} onClick={() => window.print()} data-testid="cmp-print">
            Imprimir / PDF
          </button>
        </div>
      </div>

      <div className="flex items-center gap-2 sm:gap-3">
        <div className="flex-1 min-w-0 flex items-center gap-2.5 px-3 py-2.5 rounded-[11px] bg-[#16161D] border border-[rgba(200,255,62,.45)]">
          <div className="w-9 h-9 shrink-0 rounded-[10px] bg-[#C8FF3E] text-[#0E0E12] font-extrabold text-sm grid place-items-center">
            {a.shirtNumber}
          </div>
          <div className="min-w-0">
            <b className="block text-[14px] truncate">{keeperName(a)}</b>
            <span className="text-[10.5px] text-[#8A8A98]">
              {isSampleKeeper(a.id) ? `Jugador genérico · ${a.minutesLast6} min` : "Arquero real · clips verificados"}
            </span>
          </div>
        </div>
        <div className="text-[12px] font-extrabold text-[#6E6E7C]">VS</div>
        <div className="flex-1 min-w-0 flex items-center gap-2.5 px-3 py-2.5 rounded-[11px] bg-[#16161D] border border-[rgba(158,140,255,.45)] justify-end text-right">
          <div className="min-w-0">
            <b className="block text-[14px] truncate">{keeperName(b)}</b>
            <span className="text-[10.5px] text-[#8A8A98]">
              {isSampleKeeper(b.id) ? `Jugador genérico · ${b.minutesLast6} min` : "Arquero real · clips verificados"}
            </span>
          </div>
          <div className="w-9 h-9 shrink-0 rounded-[10px] bg-[#9E8CFF] text-[#0E0E12] font-extrabold text-sm grid place-items-center">
            {b.shirtNumber}
          </div>
        </div>
      </div>

      {bothSample ? (
        <div className="card px-3 sm:px-4 py-3 flex flex-col justify-around" data-testid="cmp-bars">
          {metrics.map((m) => {
            const left = m.values[leftId];
            const right = m.values[rightId];
            if (!left || !right) return null;
            const max = maxFor(m.key) * 1.15;
            const leftWins = left.numeric >= right.numeric;
            return (
              <div key={m.key} className="grid grid-cols-[44px_1fr_96px_1fr_44px] sm:grid-cols-[62px_1fr_200px_1fr_62px] items-center gap-1.5 sm:gap-3 py-2">
                <div className="text-[14px] sm:text-[15px] font-bold tabular-nums text-right" style={{ color: "#C8FF3E", opacity: leftWins ? 1 : 0.7 }}>
                  {left.label}
                </div>
                <div className="h-2.5 rounded-[5px] bg-[#24242E] relative overflow-hidden">
                  <i
                    className="absolute top-0 bottom-0 right-0 rounded-[5px] bg-[#C8FF3E]"
                    style={{ width: `${(left.numeric / max) * 100}%`, opacity: leftWins ? 1 : 0.5 }}
                  />
                </div>
                <div className="text-center">
                  <div className="text-[11px] sm:text-[12px] font-semibold text-[#D7D7E0] leading-tight">{m.label}</div>
                  <small className="block text-[9.5px] text-[#6E6E7C] font-medium mt-0.5">{m.window}</small>
                </div>
                <div className="h-2.5 rounded-[5px] bg-[#24242E] relative overflow-hidden">
                  <i
                    className="absolute top-0 bottom-0 left-0 rounded-[5px] bg-[#9E8CFF]"
                    style={{ width: `${(right.numeric / max) * 100}%`, opacity: !leftWins ? 1 : 0.5 }}
                  />
                </div>
                <div className="text-[14px] sm:text-[15px] font-bold tabular-nums" style={{ color: "#C9C3FF", opacity: !leftWins ? 1 : 0.7 }}>
                  {right.label}
                </div>
              </div>
            );
          })}
        </div>
      ) : null}

      <section className="card p-4 flex flex-col gap-3 border-l-[3px] border-l-[#C8FF3E]" data-testid="cmp-diff">
        <div className="flex items-start justify-between gap-2 flex-wrap">
          <div>
            <h3 className="text-[15px] font-bold">Qué explica la diferencia (en video)</h3>
            <p className="text-[11px] text-[#8A8A98] mt-0.5">
              Diferencias ordenadas de mayor a menor. Cada dimensión enlaza a los clips que la ilustran; tocá un clip para saltar directo a la jugada.
            </p>
          </div>
          <span className="st lav">{bothSample ? "Muestra ilustrativa" : "Clips reales y de muestra, rotulados"}</span>
        </div>
        <div className="grid gap-2.5 lg:grid-cols-2">
          {topRows.map((r, idx) => (
            <div key={r.dim.key} className="border border-[#24242E] rounded-[10px] p-3 bg-[#121218] flex flex-col gap-2" data-testid="cmp-diff-row">
              <div className="flex items-start justify-between gap-2">
                <b className="text-[13px] leading-tight">
                  {idx + 1}. {r.dim.label}
                </b>
                <span className="text-[10px] text-[#6E6E7C] shrink-0">{r.dim.clipCount ? "clips" : r.dim.window}</span>
              </div>
              <p className="text-[11.5px] text-[#C4C4CF]">
                <span style={{ color: "#C8FF3E" }}>{keeperName(a)}: {sideText(r.a, r.dim)}</span>
                <span className="text-[#6E6E7C]"> · </span>
                <span style={{ color: "#C9C3FF" }}>{keeperName(b)}: {sideText(r.b, r.dim)}</span>
              </p>
              <p className="text-[11px] text-[#FFC46B]">{r.gapText}</p>
              <div className="grid gap-2 sm:grid-cols-2">
                {[r.a, r.b].map((side) => (
                  <div key={side.player.id} className="flex flex-col gap-1">
                    <span className="text-[10.5px] font-semibold text-[#9A9AA8]">
                      {keeperName(side.player)} · {side.real ? "clips reales" : "clips de muestra"}
                    </span>
                    {side.clips.length ? (
                      side.clips.slice(0, 4).map((ev) => (
                        <Link key={ev.id} href={`/player?id=${ev.id}`} className={`chip ${side.real ? "match-chip" : "tag"}`} data-testid="cmp-clip-link">
                          {ev.matchClock} · {ACTION_SHORT[ev.action]}
                          {side.real ? " · real" : ""}
                        </Link>
                      ))
                    ) : (
                      <span className="text-[10.5px] text-[#6E6E7C]">Sin clips cargados para esta dimensión.</span>
                    )}
                    {side.clips.length > 4 ? <span className="text-[10px] text-[#6E6E7C]">+{side.clips.length - 4} clips más en la biblioteca</span> : null}
                  </div>
                ))}
              </div>
              <Link href={clipsHref([leftId, rightId], r.dim.actions)} className="cta self-start">
                Ver en biblioteca →
              </Link>
            </div>
          ))}
        </div>
        <p className="text-[10.5px] text-[#8A8A98]">
          Minutos y carga: {keeperName(a)} {a.minutesLast6} min ({a.loadLabel}) · {keeperName(b)} {b.minutesLast6} min ({b.loadLabel}).{" "}
          {!bothSample ? "Para el arquero real, los minutos corresponden a los partidos reales analizados." : ""} El criterio final es del cuerpo técnico.
        </p>
      </section>

      <div className="flex items-center justify-between gap-3 flex-wrap">
        <span className="text-[10.5px] text-[#8A8A98]">
          {bothSample ? "Muestra · últimos 6 partidos ilustrativos · cada diferencia enlazada a su clip de muestra" : "Real y muestra rotulados por separado"}
        </span>
        <div className="flex gap-2 flex-wrap">
          {metrics
            .filter((m) => m.actionFilter)
            .map((m) => (
              <Link key={m.key} href={clipsHref([leftId, rightId], Array.isArray(m.actionFilter) ? m.actionFilter : m.actionFilter ? [m.actionFilter] : null)} className="chip tag">
                Clips · {m.label}
              </Link>
            ))}
          <Link href={clipsHref([leftId, rightId], null)} className="cta">
            Ver clips comparados →
          </Link>
        </div>
      </div>

      <div className="cmp-print-only" aria-hidden="true">
        <h1>Comparativo de arqueros · {keeperName(a)} vs {keeperName(b)}</h1>
        <p>{bothSample ? SAMPLE_LABEL + " · no son estadísticas reales." : "Incluye al arquero real (clips verificados) y datos de muestra: no se comparan cifras entre fuentes distintas."}</p>
        <p>El criterio y la decisión final son del cuerpo técnico.</p>
        <table>
          <thead>
            <tr>
              <th>Dimensión</th>
              <th>{keeperName(a)}</th>
              <th>{keeperName(b)}</th>
              <th>Diferencia</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.dim.key}>
                <td>{r.dim.label}</td>
                <td>{sideText(r.a, r.dim)}</td>
                <td>{sideText(r.b, r.dim)}</td>
                <td>{r.gapText}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <h2>Qué explica la diferencia (en video)</h2>
        {topRows.map((r) => (
          <div key={r.dim.key}>
            <b>{r.dim.label}</b>
            <ul>
              {[r.a, r.b].flatMap((side) =>
                side.clips.slice(0, 4).map((ev) => (
                  <li key={ev.id}>
                    {keeperName(side.player)} · {clipLine(ev)}
                  </li>
                )),
              )}
            </ul>
          </div>
        ))}
      </div>
    </div>
  );
}
