"use client";

import { useState } from "react";
import { CATEGORIAS, ESCALA_MAX, PILARES, fmtPuntaje, sampleObservado, type CategoriaId } from "@/lib/metodologia/pilares";

function Barra({ v }: { v: number | null }) {
  const pct = v == null ? 0 : (v / ESCALA_MAX) * 100;
  return (
    <div className="h-[7px] rounded-full bg-[#1c1c26] overflow-hidden flex-1 min-w-[48px]" aria-hidden>
      {v != null && <div className="h-full rounded-full bg-[#9E8CFF]" style={{ width: pct + "%" }} />}
    </div>
  );
}

/**
 * Perfil por pilares (táctico, técnico, mental, físico) con 30 atributos, escala hasta 5 en pasos de 0,5.
 * - Arqueros genéricos de muestra: valores ilustrativos rotulados como muestra.
 * - Jugadores reales: celdas vacías; los valores los carga el cuerpo técnico.
 * - Perfil objetivo por categoría: vacío hasta que lo cargue el Departamento de Arqueros/as.
 */
export function PilaresPerfil({ playerId, nombre }: { playerId: string; nombre: string }) {
  const [cat, setCat] = useState<CategoriaId>("mayor_m");
  const obs = sampleObservado(playerId);
  const esMuestra = obs != null;
  return (
    <div className="card p-4 flex flex-col gap-3" data-testid="pilares-perfil">
      <div className="flex items-start justify-between gap-2 flex-wrap">
        <div>
          <h4 className="text-[14px] font-bold">Perfil · arquero/a de Selección</h4>
          <p className="text-[11px] text-[#8A8A98] mt-0.5">
            4 pilares · 30 atributos · escala hasta 5, en pasos de 0,5 · {nombre}
          </p>
        </div>
        {esMuestra ? (
          <span className="st lav">Datos de muestra · valores ilustrativos, no reales</span>
        ) : (
          <span className="st amb">Sin valores · los carga el cuerpo técnico</span>
        )}
      </div>
      <div className="flex gap-1.5 flex-wrap items-center">
        <span className="text-[10.5px] text-[#8A8A98] mr-1">Categoría (perfil objetivo)</span>
        {CATEGORIAS.map((c) => (
          <button key={c.id} className={"chip" + (cat === c.id ? " on" : "")} onClick={() => setCat(c.id)}>
            {c.label}
          </button>
        ))}
      </div>
      <div className="grid gap-3 md:grid-cols-2">
        {PILARES.map((p) => (
          <div key={p.id} className="border border-[#24242E] rounded-[10px] p-3 bg-[#121218]">
            <div className="text-[12.5px] font-bold tracking-wide uppercase text-[#C8FF3E]">{p.label}</div>
            {p.grupos.map((g, gi) => (
              <div key={gi} className="mt-2">
                {g.label && <div className="text-[10.5px] text-[#9E8CFF] font-semibold mb-1">{g.label}</div>}
                <table className="w-full text-[11.5px]">
                  <thead className="sr-only">
                    <tr>
                      <th>Atributo</th>
                      <th>Observado</th>
                      <th>Objetivo</th>
                    </tr>
                  </thead>
                  <tbody>
                    {g.atributos.map((at) => {
                      const v = obs ? obs[at.id] : null;
                      return (
                        <tr key={at.id} className="border-t border-[#22222C]">
                          <td className="py-1 pr-2 w-[48%]">{at.label}</td>
                          <td className="py-1 pr-2">
                            <div className="flex items-center gap-2">
                              <Barra v={v} />
                              <span className="tabular-nums w-[24px] text-right font-semibold">{fmtPuntaje(v)}</span>
                            </div>
                          </td>
                          <td className="py-1 text-right tabular-nums text-[#6E6E7C] w-[44px]" title="Perfil objetivo de la categoría: lo carga el Departamento de Arqueros/as">
                            —
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ))}
          </div>
        ))}
      </div>
      <p className="text-[10.5px] text-[#6E6E7C]">
        Columna derecha: perfil objetivo de {CATEGORIAS.find((c) => c.id === cat)?.label} — vacío hasta que lo cargue el Departamento de Arqueros/as.
        {esMuestra ? " Los valores observados son de muestra para un arquero genérico." : " Pulso no inventa puntajes de jugadores reales."} El criterio final es del cuerpo técnico.
      </p>
    </div>
  );
}
