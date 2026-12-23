"use client";

import Link from "next/link";
import { useState } from "react";
import { RIVALS, SAMPLE_LABEL, type GoalCell } from "@/data/sample-extra";
import { events } from "@/lib/fixture";
import { GoalMap } from "./SetPieceViz";
import { RivalBriefing } from "./RivalBriefing";

const CORNER_ROWS = [
  { key: "cerrado", label: "Cerrados" },
  { key: "abierto", label: "Abiertos" },
  { key: "corto", label: "Jugada corta" },
  { key: "primer_palo", label: "Primer palo" },
  { key: "segundo_palo", label: "Segundo palo" },
] as const;

export function RivalesBoard() {
  const [rivalId, setRivalId] = useState(RIVALS[0].id);
  const [takerIdx, setTakerIdx] = useState(0);
  const [cell, setCell] = useState<GoalCell | null>(null);
  const rival = RIVALS.find((r) => r.id === rivalId)!;
  const taker = rival.penaltyTakers[Math.min(takerIdx, rival.penaltyTakers.length - 1)];
  const maxCorner = Math.max(...Object.values(rival.cornersFor));
  const sampleCornerClips = events.filter((e) => e.source !== "real" && e.action.startsWith("corner_contra")).length;
  const iaHref = `/ia?q=${encodeURIComponent(`Informe pre-partido ${rival.name}`)}`;

  return (
    <>
      <div className="flex items-end justify-between gap-3 flex-wrap">
        <div>
          <h1 className="text-[21px] font-bold tracking-tight">Análisis del rival · arqueros y ABP rival</h1>
          <p className="text-[11.5px] text-[#8A8A98] mt-1">Patrones de córners, pateadores de penales, remates concedidos y alertas para la charla pre-partido</p>
        </div>
        <span className="st lav">{SAMPLE_LABEL} · Rival A / Rival B</span>
      </div>

      <div className="flex gap-1.5 flex-wrap items-center">
        {RIVALS.map((r) => (
          <button key={r.id} className={`chip${r.id === rivalId ? " on" : ""}`} onClick={() => { setRivalId(r.id); setTakerIdx(0); setCell(null); }}>
            {r.name}
          </button>
        ))}
        <span className="text-[11px] text-[#8A8A98] ml-2">{rival.nextMatch}</span>
      </div>

      <div className="grid gap-3.5 lg:grid-cols-3">
        <div className="card p-4 flex flex-col gap-2.5">
          <h4 className="text-[13px] font-bold">Córners a favor del rival</h4>
          {CORNER_ROWS.map((row) => {
            const v = rival.cornersFor[row.key];
            return (
              <div key={row.key} className="grid grid-cols-[96px_1fr_28px] items-center gap-2">
                <span className="text-[11px] text-[#C4C4CF]">{row.label}</span>
                <div className="h-2.5 rounded-[5px] bg-[#24242E] overflow-hidden">
                  <i className="block h-full rounded-[5px] bg-[#9E8CFF]" style={{ width: `${(v / maxCorner) * 100}%` }} />
                </div>
                <b className="text-[12px] tabular-nums text-right">{v}</b>
              </div>
            );
          })}
          <Link href="/clips?category=pelota_parada&actions=corner_contra_cerrado,corner_contra_abierto,corner_contra_corto,corner_contra_primer_palo,corner_contra_segundo_palo" className="cta self-start mt-1">
            Ver {sampleCornerClips} clips de córners en contra (muestra) →
          </Link>
        </div>

        <div className="card p-4 flex flex-col gap-2.5">
          <div className="flex items-center justify-between">
            <h4 className="text-[13px] font-bold">Pateadores de penales</h4>
            <span className="text-[10px] text-[#8A8A98]">Clic en una zona</span>
          </div>
          <div className="flex gap-1.5 flex-wrap">
            {rival.penaltyTakers.map((t, i) => (
              <button key={t.name} className={`chip${i === takerIdx ? " tag on" : ""}`} onClick={() => { setTakerIdx(i); setCell(null); }}>
                {t.name} · {t.foot}
              </button>
            ))}
          </div>
          <GoalMap counts={taker.cells} active={cell} onSelect={setCell} />
          <p className="text-[11px] text-[#C4C4CF]">
            {cell
              ? `${taker.cells[cell] ?? 0} de ${taker.attempts} penales a esa zona.`
              : `${taker.attempts} penales registrados en la muestra. Elegí una zona para ver la tendencia.`}
          </p>
          <p className="text-[10.5px] text-[#C9C3FF]">Las zonas son una guía; el criterio final es del cuerpo técnico.</p>
          <Link href="/clips?category=arqueros&actions=penal" className="chip tag self-start">Clips de penales (muestra)</Link>
        </div>

        <div className="card p-4 flex flex-col gap-2.5">
          <h4 className="text-[13px] font-bold">Remates concedidos en jugada detenida</h4>
          {rival.setPieceShotsConceded.map((s) => (
            <div key={s.label} className="flex items-center justify-between border-b border-[#22222C] pb-2 last:border-0">
              <span className="text-[11.5px] text-[#C4C4CF]">{s.label}</span>
              <b className="text-[15px] tabular-nums text-[#C8FF3E]">{s.value}</b>
            </div>
          ))}
          <p className="text-[10px] text-[#6E6E7C]">Últimos 6 partidos ilustrativos del rival.</p>
        </div>
      </div>

      <RivalBriefing rival={rival} />

      <div className="card p-4 border-l-[3px] border-l-[#FFC46B]">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <h4 className="text-[13px] font-bold">Alertas automáticas de patrones · {rival.name}</h4>
          <span className="st amb">Control humano · revisar antes de la charla</span>
        </div>
        <ul className="mt-2 flex flex-col gap-1.5">
          {rival.alerts.map((a) => (
            <li key={a.text} className="text-[12px] flex gap-2">
              <span className={a.level === "alta" ? "text-[#FFC46B]" : "text-[#9E8CFF]"}>{a.level === "alta" ? "▲" : "●"}</span>
              {a.text}
            </li>
          ))}
        </ul>
        <div className="flex gap-2 flex-wrap mt-3">
          <Link href={iaHref} className="cta">Generar informe pre-partido con IA →</Link>
          <Link href={`/ia?q=${encodeURIComponent(rival.query)}`} className="chip tag">Buscar clips relacionados</Link>
        </div>
      </div>
    </>
  );
}
