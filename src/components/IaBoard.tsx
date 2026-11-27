"use client";

import Link from "next/link";
import { useState } from "react";
import { ACTION_SHORT } from "@/lib/catalog";
import { matchById, playerById } from "@/lib/fixture";
import type { AskResult } from "@/lib/types";
import { PitchThumb } from "./PitchThumb";

const REAL_SUGGESTIONS = [
  "Mostrame las atajadas de Dibu contra Brentford",
  "Córners en contra contra Brentford y el gol del 1-0",
  "Qué pasó en el mano a mano del minuto 82",
];

const SAMPLE_SUGGESTIONS = [
  "Mostrame todas las salidas aéreas del Arquero #1 bajo presión en los últimos 4 partidos",
  "Córners en contra al primer palo",
  "Penales atajados del Arquero #12",
];

const SUGGESTIONS = [...REAL_SUGGESTIONS, ...SAMPLE_SUGGESTIONS];

export function IaBoard() {
  const [query, setQuery] = useState(SUGGESTIONS[0]);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<AskResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function ask(q = query) {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/ask", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query: q }),
      });
      if (!res.ok) throw new Error("No se pudo consultar el asistente.");
      const data = (await res.json()) as AskResult;
      setResult(data);
      setQuery(q);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error inesperado");
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <div>
        <h1 className="text-[21px] font-bold tracking-tight">Asistente IA</h1>
        <p className="font-display text-[17px] text-[#C9C3FF] mt-2 leading-snug">
          La IA acelera el análisis; el criterio y la decisión final siguen siendo del cuerpo técnico.
        </p>
      </div>

      <form
        className="rounded-[14px] p-[2px]"
        style={{ background: "linear-gradient(90deg,#C8FF3E,#9E8CFF)" }}
        onSubmit={(e) => {
          e.preventDefault();
          void ask();
        }}
      >
        <div className="bg-[#16161D] rounded-[12px] p-3">
          <div className="text-[11px] font-bold text-[#C8FF3E] tracking-wide">✦ Preguntale a Pulso Fútbol</div>
          <div className="flex items-start gap-3 mt-2">
            <textarea
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              rows={2}
              className="flex-1 bg-transparent outline-none resize-none text-[14px] leading-snug text-[#F4F4F8]"
              placeholder="Escribí una consulta sobre jugadas etiquetadas…"
            />
            <button type="submit" className="w-[34px] h-[34px] rounded-[10px] bg-[#C8FF3E] grid place-items-center flex-none" aria-label="Consultar" disabled={loading}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#0E0E12" strokeWidth="2.6">
                <path d="M5 12h14M13 6l6 6-6 6" />
              </svg>
            </button>
          </div>
        </div>
      </form>

      <div className="flex flex-wrap gap-1.5 items-center">
        <span className="text-[9.5px] tracking-[1.1px] text-[#6E6E7C] font-bold uppercase">Partido real</span>
        {REAL_SUGGESTIONS.map((s) => (
          <button key={s} className="chip tag" onClick={() => void ask(s)}>
            {s.length > 56 ? `${s.slice(0, 56)}…` : s}
          </button>
        ))}
      </div>
      <div className="flex flex-wrap gap-1.5 items-center">
        <span className="text-[9.5px] tracking-[1.1px] text-[#6E6E7C] font-bold uppercase">Muestra</span>
        {SAMPLE_SUGGESTIONS.map((s) => (
          <button key={s} className="chip" onClick={() => void ask(s)}>
            {s.length > 52 ? `${s.slice(0, 52)}…` : s}
          </button>
        ))}
      </div>

      {loading ? <p className="text-sm text-[#8A8A98]">Buscando en las jugadas etiquetadas…</p> : null}
      {error ? <p className="text-sm text-[#FFC46B]">{error}</p> : null}

      {result ? (
        <>
          <div className="flex justify-between items-center flex-wrap gap-2">
            <b className="text-[13px]">{result.clips.length} clips etiquetados encontrados</b>
            <span className="text-[10.5px] text-[#8A8A98]">
              {result.source === "openai" ? "Redacción con modelo · " : "Motor sobre eventos · "}
              {result.clips.some((c) => c.source === "real") ? "incluye clips reales de Brentford vs Chelsea" : "video etiquetado de muestra"}
            </span>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5">
            {result.clips.slice(0, 8).map((clip, i) => (
              <Link
                key={clip.id}
                href={`/player?id=${clip.id}`}
                className={`bg-[#16161D] border rounded-[10px] overflow-hidden ${i === 0 ? "border-[#C8FF3E]" : "border-[#24242E]"}`}
              >
                <div className="relative h-[82px] grid place-items-center bg-[#1E4429]">
                  <PitchThumb accent={i === 0 ? "lime" : "lavender"} />
                  <span className="absolute left-1.5 top-1.5 text-[9.5px] font-bold bg-[rgba(14,14,18,.8)] px-1.5 py-0.5 rounded text-[#C8FF3E]">
                    {clip.matchClock}
                  </span>
                </div>
                <div className="px-2.5 py-1.5">
                  <b className="block text-[11px]">{clip.title}</b>
                  <em className="not-italic text-[9.5px] text-[#C9C3FF]">
                    {ACTION_SHORT[clip.action]} · {matchById(clip.matchId)?.label}
                  </em>
                </div>
              </Link>
            ))}
          </div>

          {result.clips.length > 8 ? (
            <p className="text-[11px] text-[#8A8A98]">{result.clips.length - 8} clips más en la lista completa.</p>
          ) : null}

          <div className="card p-4 border-l-[3px] border-l-[#9E8CFF]">
            <div className="flex items-center gap-2 text-[12px] font-bold">
              <span className="text-[#9E8CFF]">✦</span>
              Síntesis pre-partido
              <span className="st lav ml-auto text-[9.5px] py-[3px] px-2">Borrador para el cuerpo técnico</span>
            </div>
            <textarea
              className="w-full mt-2 bg-transparent outline-none text-[12.5px] leading-relaxed text-[#DADAE3] resize-y min-h-[96px]"
              defaultValue={result.draft}
              key={result.draft}
            />
            <div className="flex flex-wrap gap-1.5 mt-2.5">
              <Link href={result.clips[0] ? `/player?id=${result.clips[0].id}` : "/clips"} className="st lime">
                Ver {result.clips.length} clips
              </Link>
              <span className="st" style={{ border: "1px solid #2E2E3A", color: "#A9A9B6" }}>
                Fuente: video etiquetado propio
              </span>
              <span className="st" style={{ border: "1px solid #2E2E3A", color: "#A9A9B6" }}>
                Control humano · no reemplaza al DT
              </span>
            </div>
            <p className="text-[10.5px] text-[#8A8A98] mt-2">{result.notice}</p>
          </div>

          <div className="card overflow-hidden">
            {result.clips.map((clip) => (
              <Link
                key={clip.id}
                href={`/player?id=${clip.id}`}
                className="flex items-center gap-3 px-3.5 py-2.5 border-b border-[#20202A] last:border-0 hover:bg-white/2"
              >
                <span className="text-[12px] font-bold text-[#9E8CFF] tabular-nums w-11">{clip.matchClock}</span>
                <span className="flex-1">
                  <span className="block text-[12.5px] font-semibold">{clip.title}</span>
                  <span className="block text-[10.5px] text-[#8A8A98]">
                    {playerById(clip.playerId)?.displayName} · {matchById(clip.matchId)?.label} · {ACTION_SHORT[clip.action]}
                  </span>
                </span>
                <span className="text-[#C8FF3E] text-[12px] font-semibold">Ir al segundo exacto →</span>
              </Link>
            ))}
          </div>
        </>
      ) : (
        <p className="text-[12.5px] text-[#8A8A98]">
          El asistente busca siempre sobre las jugadas ya etiquetadas. Si hay una clave de OpenAI en el servidor, redacta el
          borrador a partir de esos resultados; si no, el motor determinístico arma la misma lista y un resumen calculado.
        </p>
      )}
    </>
  );
}
