"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { RIVALS, SAMPLE_LABEL, rivalFromQuery } from "@/data/sample-extra";
import { ACTION_SHORT } from "@/lib/catalog";
import { matchById, playerById } from "@/lib/fixture";
import { buildPrematchReport, isPrematchQuery, type PrematchReport } from "@/lib/prematch";
import type { AskResult } from "@/lib/types";

import { PitchThumb } from "./PitchThumb";
import { matchAccent } from "@/lib/matchAccent";
import { DEMO_GUIDE_QUESTIONS, type DemoGuide } from "@/lib/demo-guide";

type AskWithGuide = AskResult & { guide?: DemoGuide };
const GUIDE_GROUPS = ["Arqueros", "Pelota parada", "Ideas · Arsenal", "Sesión de campo"] as const;

const REAL_SUGGESTIONS = [
  "Remates y duelos de Dibu contra Brentford",
  "Salidas del arco y centros de Dibu",
  "ABP defensivo contra Brentford y el gol del 1-0",
  "Qué pasó en el duelo 1 vs 1 del minuto 82",
  "Faltas de Messi contra Benín",
  "Penales de Messi",
  "Penal de Messi y el gol del 3-0 contra Benín",
  "ABP ofensivo contra Benín y el gol del 1-0",
];

const SAMPLE_SUGGESTIONS = [
  "Centros aéreos del Arquero #1 con presión en los últimos 4 partidos",
  "ABP defensivo: córners al primer palo",
  "Juego con los pies del Arquero #12 con presión",
];

const REPORT_SUGGESTIONS = RIVALS.map((r) => `Informe pre-partido ${r.name}`);

export function IaBoard() {
  const params = useSearchParams();
  const DEFAULT_Q = REAL_SUGGESTIONS[0];
  const initialQ = params.get("q") ?? DEFAULT_Q;
  const [query, setQuery] = useState(initialQ);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<AskWithGuide | null>(null);
  const [report, setReport] = useState<PrematchReport | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  // Evita que una respuesta lenta anterior (p. ej. la carga inicial) pise a la última consulta elegida.
  const askSeq = useRef(0);

  async function ask(q = query) {
    const seq = ++askSeq.current;
    setLoading(true);
    setError(null);
    setCopied(false);
    try {
      if (isPrematchQuery(q) || (rivalFromQuery(q) && /informe/i.test(q))) {
        const rival = rivalFromQuery(q);
        if (seq !== askSeq.current) return;
        setReport(buildPrematchReport(rival?.id));
        setResult(null);
        setQuery(q);
        setLoading(false);
        return;
      }
      setReport(null);
      const res = await fetch("/api/ask", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query: q }),
      });
      if (!res.ok) throw new Error("No se pudo consultar el asistente.");
      const data = (await res.json()) as AskWithGuide;
      if (seq !== askSeq.current) return;
      setResult(data);
      setQuery(q);
    } catch (err) {
      if (seq === askSeq.current) setError(err instanceof Error ? err.message : "Error inesperado");
    } finally {
      if (seq === askSeq.current) setLoading(false);
    }
  }

  useEffect(() => {
    // Sin ?q= abre con una respuesta ya cargada (consulta real de Dibu).
    const q = params.get("q") ?? DEFAULT_Q;
    setQuery(q);
    void ask(q);
    // Solo al montar o cuando cambia q de la URL.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params]);

  async function copyReport() {
    if (!report) return;
    try {
      await navigator.clipboard.writeText(report.plainText);
      setCopied(true);
    } catch {
      setError("No se pudo copiar el informe.");
    }
  }

  return (
    <>
      <div>
        <h1 className="text-[21px] font-bold tracking-tight">Preguntale a Pulso Fútbol</h1>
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
              placeholder="Preguntá con tu vocabulario (duelos, centros, ABP defensivo…) o pedí el pre-partido rival…"
            />
            <button type="submit" className="w-[34px] h-[34px] rounded-[10px] bg-[#C8FF3E] grid place-items-center flex-none" aria-label="Consultar" disabled={loading}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#0E0E12" strokeWidth="2.6">
                <path d="M5 12h14M13 6l6 6-6 6" />
              </svg>
            </button>
          </div>
        </div>
      </form>

      <section
        data-testid="demo-guide-questions"
        className="card p-3.5 flex flex-col gap-2.5 border-[rgba(200,255,62,.28)]"
      >
        <div className="flex items-center gap-2 flex-wrap">
          <b className="text-[12.5px]">Preguntas rápidas para la demo</b>
          <span className="st lav text-[9.5px] py-[3px] px-2">Arqueros · Pelota parada · Ideas</span>
        </div>
        <p className="text-[10.5px] text-[#8A8A98] leading-snug">
          Un clic y la respuesta sale al instante, con enlaces a cada sección. Son guías fijas sobre el contenido público de la demo:
          aclaran qué es muestra, qué es referencia oficial y qué es hipótesis sujeta a criterio del CT.
        </p>
        {GUIDE_GROUPS.map((g) => (
          <div key={g} className="flex flex-wrap gap-1.5 items-center">
            <span className="text-[9.5px] tracking-[1.1px] text-[#C8FF3E] font-bold uppercase sm:min-w-[112px]">{g}</span>
            {DEMO_GUIDE_QUESTIONS.filter((d) => d.group === g).map((d) => (
              <button
                key={d.question}
                type="button"
                data-testid="demo-guide-chip"
                className="chip text-left whitespace-normal"
                onClick={() => void ask(d.question)}
              >
                {d.question}
              </button>
            ))}
          </div>
        ))}
      </section>

      <div className="flex flex-wrap gap-1.5 items-center">
        <span className="text-[9.5px] tracking-[1.1px] text-[#6E6E7C] font-bold uppercase">Partidos reales</span>
        {REAL_SUGGESTIONS.map((s) => (
          <button key={s} className="chip tag" onClick={() => void ask(s)}>
            {s.length > 56 ? `${s.slice(0, 56)}…` : s}
          </button>
        ))}
      </div>
      <div className="flex flex-wrap gap-1.5 items-center">
        <span className="text-[9.5px] tracking-[1.1px] text-[#6E6E7C] font-bold uppercase">Informe pre-partido (muestra)</span>
        {REPORT_SUGGESTIONS.map((s) => (
          <button key={s} className="chip tag" onClick={() => void ask(s)}>
            {s}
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

      {loading ? <p className="text-sm text-[#8A8A98]">Preparando la respuesta…</p> : null}
      {error ? <p className="text-sm text-[#FFC46B]">{error}</p> : null}

      {report ? <PrematchView report={report} copied={copied} onCopy={() => void copyReport()} /> : null}

      {result?.guide && !loading ? <GuideView query={result.query} guide={result.guide} notice={result.notice} /> : null}

      {result && !result.guide ? (
        <>
          <div className="flex justify-between items-center flex-wrap gap-2">
            <b className="text-[13px]">{result.clips.length} clips etiquetados encontrados</b>
            <span className="text-[10.5px] text-[#8A8A98]">
              {result.source === "openai" ? "Redacción con modelo · " : "Motor sobre eventos · "}
              {result.clips.some((c) => c.source === "real") ? "incluye clips de partidos reales analizados" : "video etiquetado de muestra"}
            </span>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5">
            {result.clips.slice(0, 8).map((clip, i) => (
              <Link
                key={clip.id}
                href={`/player?id=${clip.id}`}
                data-match={matchAccent(clip.matchId)}
                className={`match-tile bg-[#16161D] border rounded-[10px] overflow-hidden ${i === 0 ? "border-[#C8FF3E]" : "border-[#24242E]"}`}
              >
                <div className="relative h-[82px] grid place-items-center bg-[#1E4429]">
                  <PitchThumb accent={i === 0 ? "lime" : "lavender"} />
                  <span className="absolute left-1.5 top-1.5 text-[9.5px] font-bold bg-[rgba(14,14,18,.8)] px-1.5 py-0.5 rounded text-[#C8FF3E]">
                    {clip.matchClock}
                  </span>
                </div>
                <div className="px-2.5 py-1.5">
                  <b className="block text-[11px]">{clip.title}</b>
                  <em className="flex items-center gap-1.5 not-italic text-[9.5px] font-semibold match-time">
                    <span className="match-dot" />
                    <span className="truncate">{ACTION_SHORT[clip.action]} · {matchById(clip.matchId)?.label}</span>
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
                data-match={matchAccent(clip.matchId)}
                className="match-row flex items-center gap-3 px-3.5 py-2.5 border-b border-[#20202A] last:border-0 hover:bg-white/2"
              >
                <span className="match-time text-[12px] font-bold tabular-nums w-11">{clip.matchClock}</span>
                <span className="flex-1">
                  <span className="block text-[12.5px] font-semibold">{clip.title}</span>
                  <span className="flex items-center gap-1.5 flex-wrap text-[10.5px] text-[#8A8A98]">
                    {playerById(clip.playerId)?.displayName} ·
                    <span className="match-tag">{matchById(clip.matchId)?.label}</span> · {ACTION_SHORT[clip.action]}
                  </span>
                </span>
                <span className="text-[#C8FF3E] text-[12px] font-semibold">Ir al segundo exacto →</span>
              </Link>
            ))}
          </div>
        </>
      ) : !report ? (
        <p className="text-[12.5px] text-[#8A8A98]">
          Elegí una consulta sobre los partidos reales, pedí un informe pre-partido de muestra o escribí tu propia pregunta sobre jugadas ya etiquetadas.
        </p>
      ) : null}
    </>
  );
}

function PrematchView({ report, copied, onCopy }: { report: PrematchReport; copied: boolean; onCopy: () => void }) {
  return (
    <div className="flex flex-col gap-3.5">
      <div className="flex items-end justify-between gap-3 flex-wrap">
        <div>
          <h2 className="text-[18px] font-bold tracking-tight">Pre-partido rival · {report.rival.name}</h2>
          <p className="text-[11px] text-[#8A8A98] mt-1">{report.rival.nextMatch}</p>
        </div>
        <div className="flex gap-1.5 flex-wrap items-center">
          <span className="st lav">{SAMPLE_LABEL}</span>
          <button className="cta" onClick={onCopy}>{copied ? "Copiado" : "Copiar / exportar informe"}</button>
        </div>
      </div>

      <div className="card p-4">
        <h3 className="text-[13px] font-bold mb-2">Arqueros (para el E.A.)</h3>
        <ul className="flex flex-col gap-1.5">
          {report.keepers.map((k) => (
            <li key={k.name} className="text-[12.5px] leading-relaxed">
              <b>{k.name}.</b> {k.line}
            </li>
          ))}
        </ul>
        <p className="text-[11px] text-[#C9C3FF] mt-3 leading-relaxed">{report.realNote}</p>
      </div>

      <div className="grid gap-3.5 md:grid-cols-2">
        <div className="card p-4">
          <h3 className="text-[13px] font-bold mb-2">ABP ofensivo</h3>
          {report.offensive.map((row) => (
            <div key={row.label} className="flex justify-between items-center py-1.5 border-b border-[#22222C] last:border-0 text-[12px]">
              <span className="text-[#C4C4CF]">{row.label}</span>
              <b className="tabular-nums text-[#C8FF3E]">{row.value}</b>
            </div>
          ))}
        </div>
        <div className="card p-4">
          <h3 className="text-[13px] font-bold mb-2">ABP defensivo</h3>
          {report.defensive.map((row) => (
            <div key={row.label} className="flex justify-between items-center py-1.5 border-b border-[#22222C] last:border-0 text-[12px]">
              <span className="text-[#C4C4CF]">{row.label}</span>
              <b className="tabular-nums text-[#9E8CFF]">{row.value}</b>
            </div>
          ))}
        </div>
      </div>

      <div className="card p-4 border-l-[3px] border-l-[#FFC46B]">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <h3 className="text-[13px] font-bold">Análisis del rival · alertas · {report.rival.name}</h3>
          <span className="st amb">Control humano · revisar antes de la charla</span>
        </div>
        <ul className="mt-2 flex flex-col gap-1.5">
          {report.alerts.map((a) => (
            <li key={a.text} className="text-[12px] flex gap-2">
              <span className={a.level === "alta" ? "text-[#FFC46B]" : "text-[#9E8CFF]"}>{a.level === "alta" ? "▲" : "●"}</span>
              {a.text}
            </li>
          ))}
        </ul>
      </div>

      <div className="card overflow-hidden">
        <div className="px-3.5 py-2.5 border-b border-[#24242E] flex items-center justify-between flex-wrap gap-2">
          <h3 className="text-[13px] font-bold">Clips clave</h3>
          <span className="st lav">{SAMPLE_LABEL}</span>
        </div>
        {report.clips.map((clip) => (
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
            <span className="text-[#C8FF3E] text-[12px] font-semibold">Abrir en el reproductor →</span>
          </Link>
        ))}
      </div>

      <p className="text-[11px] text-[#8A8A98] leading-relaxed">
        Leyenda de control humano: este informe es un borrador armado con eventos ya etiquetados y datos de muestra del rival.
        No reemplaza la lectura del cuerpo técnico ni mezcla cifras de los partidos reales con la muestra.
      </p>
    </div>
  );
}

function GuideView({ query, guide, notice }: { query: string; guide: DemoGuide; notice: string }) {
  return (
    <div className="card p-4 border-l-[3px] border-l-[#C8FF3E] flex flex-col gap-3" data-testid="demo-guide-answer">
      <div className="flex items-center gap-2 flex-wrap text-[12px] font-bold">
        <span className="text-[#C8FF3E]">✦</span>
        <span data-testid="demo-guide-title">{guide.title}</span>
        <span className="st lime ml-auto text-[9.5px] py-[3px] px-2">Guía de la demo · respuesta fija</span>
      </div>
      <p className="text-[11px] text-[#8A8A98]">Consulta: {query}</p>
      {guide.sections.map((sec) => (
        <div key={sec.heading} className="flex flex-col gap-1">
          <b className="text-[12.5px] text-[#C9C3FF]">{sec.heading}</b>
          <ul className="flex flex-col gap-1">
            {sec.lines.map((line) => (
              <li key={line} className="text-[12.5px] leading-relaxed text-[#DADAE3] flex gap-2">
                <span className="text-[#9E8CFF]">●</span>
                <span>{line}</span>
              </li>
            ))}
          </ul>
        </div>
      ))}
      <div className="flex flex-wrap gap-1.5" data-testid="demo-guide-links">
        {guide.links.map((l) =>
          l.external ? (
            <a key={l.href + l.label} href={l.href} target="_blank" rel="noopener noreferrer" className="st" style={{ border: "1px solid #2E2E3A", color: "#C9C3FF" }}>
              {l.label} ↗
            </a>
          ) : (
            <Link key={l.href + l.label} href={l.href} className="st lime">
              {l.label} →
            </Link>
          ),
        )}
      </div>
      <div className="rounded-[9px] border border-[#3A3320] bg-[#1A1710] px-3 py-2 flex flex-col gap-1" data-testid="demo-guide-rigor">
        {guide.rigor.map((r) => (
          <p key={r} className="text-[11px] leading-snug text-[#FFD79A]">
            {r}
          </p>
        ))}
      </div>
      <p className="text-[10.5px] text-[#8A8A98]">{notice}</p>
    </div>
  );
}
