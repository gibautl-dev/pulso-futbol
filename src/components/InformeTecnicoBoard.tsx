"use client";

import Link from "next/link";
import { useState } from "react";
import { SAMPLE_LABEL } from "@/data/sample-extra";
import { actionLabelFor } from "@/lib/catalog";
import type { Eficiencia, FilaTipo } from "@/lib/metodologia/competencia";
import type { EventClip } from "@/lib/types";
import { BTN_GHOST, copyText, printCss, useLocalNote } from "./FichaArqueroTools";

type Efi = { id: Eficiencia; label: string; def: string; color: string };

export interface InformeBloque extends FilaTipo {
  clipsHref: string;
}

export function InformeTecnicoBoard({
  playerId,
  playerName,
  partidoLabel,
  bloques,
  eficiencia,
  noHubo,
  matchLabels,
}: {
  playerId: string;
  playerName: string;
  partidoLabel: string;
  bloques: InformeBloque[];
  eficiencia: Efi[];
  noHubo: string;
  matchLabels: Record<string, string>;
}) {
  const [foco, setFoco] = useState<string>("todas");
  const [efi, setEfi] = useState<Eficiencia | "todas">("todas");
  const [notes, setNotes] = useLocalNote("pf-informe-notas-ct:" + playerId);
  const [copied, setCopied] = useState(false);

  const conAcciones = bloques.filter((b) => b.acciones.length > 0);
  const visibles = bloques.filter((b) => foco === "todas" || b.id === foco);
  const totalAcc = bloques.reduce((n, b) => n + b.acciones.length, 0);

  function filtrar(b: InformeBloque) {
    return efi === "todas" ? b.acciones : b.acciones.filter((a) => a.ef === efi);
  }

  function plainText() {
    const lines = [
      "Comportamiento técnico en competencia · " + playerName + " · " + partidoLabel,
      SAMPLE_LABEL + " · calificaciones ilustrativas",
      "Solo arqueros genéricos de muestra. Los partidos reales no se califican: la calificación la carga el entrenador de arqueros.",
      "",
    ];
    for (const b of bloques) {
      const n = b.acciones.length;
      if (n === 0) {
        lines.push(b.label + " · " + noHubo);
        continue;
      }
      const dist = eficiencia.map((e) => e.label + " " + Math.round((b.conteo[e.id] / n) * 100) + "%").join(" · ");
      lines.push(b.label + " · Acciones / " + n + " · " + dist);
      for (const { ev, ef } of b.acciones) {
        lines.push("   · " + ev.matchClock + " · " + ev.title + " · " + (matchLabels[ev.matchId] ?? ev.matchId) + " · " + eficiencia.find((x) => x.id === ef)?.label + " · /player?id=" + ev.id);
      }
    }
    lines.push("", "Notas del entrenador de arqueros", notes.trim() ? notes.trim() : "(sin notas)", "", "El criterio final es del cuerpo técnico.");
    return lines.join("\n");
  }

  async function copy() {
    await copyText(plainText());
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2200);
  }

  return (
    <div className="flex flex-col gap-3 inf-root">
      <style>{printCss("inf")}</style>
      <div className="card p-3 flex flex-col gap-2" data-testid="informe-foco">
        <div className="flex gap-1.5 flex-wrap items-center">
          <span className="text-[11px] text-[#8A8A98] w-[62px]">Foco</span>
          <button type="button" className={"chip" + (foco === "todas" ? " on" : "")} aria-pressed={foco === "todas"} onClick={() => setFoco("todas")} data-foco="todas">
            Todas las categorías · {totalAcc}
          </button>
          {conAcciones.map((b) => (
            <button key={b.id} type="button" className={"chip" + (foco === b.id ? " on" : "")} aria-pressed={foco === b.id} onClick={() => setFoco(b.id)} data-foco={b.id}>
              {b.label} · {b.acciones.length}
            </button>
          ))}
        </div>
        <div className="flex gap-1.5 flex-wrap items-center">
          <span className="text-[11px] text-[#8A8A98] w-[62px]">Calificación</span>
          <button type="button" className={"chip" + (efi === "todas" ? " on" : "")} aria-pressed={efi === "todas"} onClick={() => setEfi("todas")} data-efi="todas">
            Todas
          </button>
          {eficiencia.map((e) => {
            const n = bloques.reduce((acc, b) => acc + b.conteo[e.id], 0);
            return (
              <button key={e.id} type="button" className={"chip" + (efi === e.id ? " on" : "")} aria-pressed={efi === e.id} onClick={() => setEfi(e.id)} data-efi={e.id} style={efi === e.id ? undefined : { color: e.color }}>
                {e.label} · {n}
              </button>
            );
          })}
          <span className="text-[10.5px] text-[#6E6E7C]">Calificación ilustrativa de muestra.</span>
        </div>
      </div>

      <div className={"grid gap-3 " + (foco === "todas" ? "sm:grid-cols-2 xl:grid-cols-3" : "")} data-testid="informe-grid">
        {visibles.map((f) => {
          const n = f.acciones.length;
          const shown = filtrar(f);
          return (
            <div key={f.id} className="card p-3.5 flex flex-col gap-2 min-w-0 overflow-hidden" data-bloque={f.id}>
              <div className="flex items-baseline justify-between gap-2">
                <b className="text-[13.5px] leading-tight">{f.label}</b>
                <span className="text-[11px] text-[#8A8A98] tabular-nums">
                  Acciones / {n}
                  {efi !== "todas" ? " · " + shown.length + " " + eficiencia.find((x) => x.id === efi)?.label.toLowerCase() : ""}
                </span>
              </div>
              {n === 0 ? (
                <div className="text-[11.5px] text-[#6E6E7C] flex items-center gap-2">
                  <span className="w-3 h-3 rounded-full bg-[#3a3a46] inline-block" /> {noHubo}
                </div>
              ) : (
                <>
                  <div className="flex h-[10px] rounded-full overflow-hidden bg-[#1c1c26]">
                    {eficiencia.map((e) => (f.conteo[e.id] ? <div key={e.id} style={{ width: (f.conteo[e.id] / n) * 100 + "%", background: e.color }} title={e.label} /> : null))}
                  </div>
                  <div className="flex gap-3 text-[11px] tabular-nums flex-wrap">
                    {eficiencia.map((e) => (
                      <span key={e.id} style={{ color: e.color }}>
                        {e.label} {Math.round((f.conteo[e.id] / n) * 100)}%
                      </span>
                    ))}
                  </div>
                  {shown.length === 0 ? (
                    <p className="text-[11.5px] text-[#6E6E7C]">Sin acciones con esta calificación en la muestra.</p>
                  ) : (
                    <ul className="grid gap-1 min-w-0">
                      {shown.map(({ ev, ef }: { ev: EventClip; ef: Eficiencia }) => {
                        const e = eficiencia.find((x) => x.id === ef)!;
                        return (
                          <li key={ev.id} className="min-w-0">
                            <Link href={"/player?id=" + ev.id} data-clip={ev.id} className="flex items-center gap-2 text-[11.5px] rounded-md px-2 py-1 bg-[#121218] border border-[#24242E] hover:border-[#C8FF3E]">
                              <span className="w-2 h-2 rounded-full flex-none" style={{ background: e.color }} />
                              <span className="truncate flex-1 min-w-0">
                                {ev.title} · <span className="text-[#8A8A98]">{actionLabelFor(ev)}</span>
                              </span>
                              <span className="text-[10.5px] text-[#8A8A98] tabular-nums flex-none">
                                {matchLabels[ev.matchId]?.split(" · ")[0]} · {ev.matchClock}
                              </span>
                              <span className="text-[10.5px] font-semibold flex-none" style={{ color: e.color }}>
                                {e.label}
                              </span>
                            </Link>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                  <div className="flex gap-3 flex-wrap text-[11px] font-semibold mt-auto pt-1">
                    <Link href={"/player?id=" + f.acciones[0].ev.id} className="text-[#C8FF3E]" data-testid="bloque-primer-clip">
                      ▶ Ver primer clip
                    </Link>
                    <Link href={f.clipsHref} className="text-[#C8FF3E]" data-testid="bloque-biblioteca">
                      Ver {n} en la biblioteca →
                    </Link>
                  </div>
                </>
              )}
            </div>
          );
        })}
      </div>

      <section className="card p-3.5 flex flex-col gap-2.5 border-l-[3px] border-l-[#C8FF3E]" data-testid="informe-notas-box">
        <div className="flex items-center gap-2 flex-wrap">
          <b className="text-[13px]">Notas del entrenador de arqueros · {playerName}</b>
          <span className="st lav">{SAMPLE_LABEL}</span>
        </div>
        <textarea
          data-testid="informe-notes"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          rows={3}
          aria-label="Notas del entrenador de arqueros"
          placeholder="Anotá acá tus observaciones sobre el comportamiento técnico. Se guardan solo en este navegador, por arquero."
          className="w-full min-w-0 rounded-lg border border-[#343444] bg-[#12121A] px-2.5 py-2 text-[12.5px] text-white outline-none focus:border-[#C8FF3E]"
        />
        <div className="flex gap-2 flex-wrap items-center">
          <button type="button" className={BTN_GHOST} onClick={copy} data-testid="informe-copy">
            {copied ? "✓ Informe copiado" : "Copiar informe"}
          </button>
          <button type="button" className={BTN_GHOST} onClick={() => window.print()} data-testid="informe-print">
            Imprimir / PDF
          </button>
          <Link href={"/perfil?id=" + playerId} className="text-[#C8FF3E] text-[11.5px] font-semibold">
            Ver ficha del arquero →
          </Link>
          <span className="text-[10.5px] text-[#6E6E7C]">Las notas quedan en este navegador; no se envían a ningún servidor.</span>
        </div>
      </section>
      <div className="inf-print-only" aria-hidden="true">
        {plainText()}
      </div>
    </div>
  );
}
