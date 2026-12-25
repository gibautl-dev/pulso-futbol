"use client";

import { useEffect, useMemo, useState } from "react";
import { cameraLabel, fmtTime, KEEPER_ORDER } from "@/lib/training/logic";
import type { KeeperLetter } from "@/lib/training/types";

interface Corte {
  camara: string;
  desde_s: number;
  hasta_s: number;
  en_compilado_s: number;
  duracion_s: number;
}
interface Ejercicio {
  n: number;
  nombre: string;
  bloque: string;
  restricciones: string[];
  tramos_originales: string[];
  inicio_s: number;
  inicio: string;
  acciones_validadas: number;
  acciones_provisorias: number;
  cortes: Corte[];
}
interface Compilado {
  arquero: KeeperLetter;
  nombre: string;
  dia: string;
  dia_label: string;
  descarga: string;
  bytes: number;
  duracion_s: number;
  acciones_validadas: number;
  acciones_provisorias: number;
  ejercicios: Ejercicio[];
}
interface Payload {
  dias: { id: string; label: string; fecha_confirmada: boolean }[];
  compilados: Compilado[];
}

function fmtDur(s: number): string {
  const t = Math.round(s);
  return Math.floor(t / 60) + ":" + String(t % 60).padStart(2, "0");
}
function fmtMB(b: number): string {
  return (b / 1048576).toFixed(1).replace(".", ",") + " MB";
}

export function CompiladoDiario({ initialKeeper = "todos" }: { initialKeeper?: "todos" | KeeperLetter }) {
  const [data, setData] = useState<Payload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [keeper, setKeeper] = useState<KeeperLetter>(initialKeeper === "todos" ? "A" : initialKeeper);
  const [dia, setDia] = useState<string>("");
  const [preview, setPreview] = useState(false);

  useEffect(() => {
    let alive = true;
    fetch("/api/entrenamiento/compilado", { cache: "no-store" })
      .then(async (r) => {
        const j = await r.json();
        if (!r.ok) throw new Error(j?.error || "Error " + r.status);
        if (!alive) return;
        const p = j as Payload;
        setData(p);
        setDia((d) => d || p.dias[0]?.id || "");
      })
      .catch((e) => alive && setError(e instanceof Error ? e.message : String(e)));
    return () => {
      alive = false;
    };
  }, []);

  // si la videoteca filtra por un arquero, el compilado lo sigue
  useEffect(() => {
    if (initialKeeper !== "todos") setKeeper(initialKeeper);
  }, [initialKeeper]);

  useEffect(() => setPreview(false), [keeper, dia]);

  const current = useMemo(() => data?.compilados.find((c) => c.arquero === keeper && c.dia === dia) ?? null, [data, keeper, dia]);
  const disponibles = useMemo(() => new Set((data?.compilados ?? []).map((c) => c.arquero + "|" + c.dia)), [data]);
  const videoUrl = current ? "/api/entrenamiento/compilado/video?arquero=" + current.arquero + "&dia=" + encodeURIComponent(current.dia) : "";

  return (
    <section className="card p-4 grid gap-3 min-w-0" id="compilado-diario" data-testid="compilado-diario" aria-labelledby="compilado-diario-titulo">
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <div className="min-w-0">
          <h2 id="compilado-diario-titulo" className="text-[16px] font-bold tracking-tight">Compilado del día por arquero</h2>
          <p className="text-[11.5px] text-[#8A8A98] mt-1 max-w-[760px]">
            Un solo video MP4 por arquero y día con todo su trabajo de la sesión, dividido por ejercicio: antes de cada ejercicio hay una placa de título y el archivo trae
            capítulos para saltar de ejercicio en el reproductor. Se arma con los tramos de cada arquero en las 4 cámaras.
          </p>
        </div>
        <span className="st amb">Confidencial</span>
      </div>

      {error && <div className="st amb self-start">⚠ {error}</div>}
      {!data && !error && <p className="text-[12px] text-[#8A8A98]">Cargando compilados…</p>}

      {data && (
        <>
          <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] sm:items-end">
            <label className="grid gap-1 text-[11px] text-[#8A8A98] min-w-0">
              Arquero
              <select
                className="w-full min-w-0 rounded-md border border-[#24242e] bg-transparent px-2.5 py-2 text-[13px] text-inherit"
                value={keeper}
                onChange={(e) => setKeeper(e.target.value as KeeperLetter)}
                data-testid="compilado-arquero"
              >
                {KEEPER_ORDER.map((L) => {
                  const c = data.compilados.find((x) => x.arquero === L);
                  return (
                    <option key={L} value={L}>
                      {c?.nombre ?? "Arquero " + L}
                      {dia && !disponibles.has(L + "|" + dia) ? " (sin compilado)" : ""}
                    </option>
                  );
                })}
              </select>
            </label>
            <label className="grid gap-1 text-[11px] text-[#8A8A98] min-w-0">
              Día de entrenamiento
              <select
                className="w-full min-w-0 rounded-md border border-[#24242e] bg-transparent px-2.5 py-2 text-[13px] text-inherit"
                value={dia}
                onChange={(e) => setDia(e.target.value)}
                data-testid="compilado-dia"
              >
                {data.dias.map((d) => (
                  <option key={d.id} value={d.id}>{d.label}</option>
                ))}
              </select>
            </label>
            {current ? (
              <a
                className="cta justify-center text-center whitespace-normal"
                href={videoUrl + "&descargar=1"}
                download={current.descarga}
                data-testid="compilado-descargar"
              >
                Descargar compilado del día (1 video)
              </a>
            ) : (
              <span className="chip opacity-60">Sin compilado para este arquero y día</span>
            )}
          </div>

          {current && (
            <>
              <div className="flex gap-2 flex-wrap items-center text-[11.5px] text-[#a9a9b6]">
                <span className="tg">{current.ejercicios.length} ejercicios</span>
                <span className="tg">duración {fmtDur(current.duracion_s)}</span>
                <span className="tg">{fmtMB(current.bytes)} · MP4 720p</span>
                <span className="tg">{current.acciones_validadas} acciones validadas</span>
                {current.acciones_provisorias > 0 && <span className="st amb">{current.acciones_provisorias} con asignación provisoria</span>}
                <button className="chip ml-auto" onClick={() => setPreview((p) => !p)} data-testid="compilado-preview-btn">
                  {preview ? "Ocultar vista previa" : "Ver vista previa"}
                </button>
              </div>

              {preview && (
                <video key={videoUrl} src={videoUrl} controls playsInline preload="metadata" className="w-full max-w-[860px] aspect-video bg-black rounded-md" data-testid="compilado-preview" />
              )}

              <div className="min-w-0">
                <div className="text-[12.5px] font-semibold mb-1.5">Índice de ejercicios · minuto dentro del compilado</div>
                <ol className="grid gap-1.5" data-testid="compilado-indice">
                  {current.ejercicios.map((e) => (
                    <li key={e.n} className="rounded-md border border-[#24242e] px-3 py-2 grid gap-1 min-w-0">
                      <div className="flex items-baseline gap-2 flex-wrap min-w-0">
                        <span className="tabular-nums font-bold text-[13px] text-[#c8ff3e] w-[42px] flex-none">{e.inicio}</span>
                        <span className="text-[13px] font-semibold min-w-0 break-words">{e.n}. {e.nombre}</span>
                        <span className="text-[11px] text-[#a9a9b6]">Bloque {e.bloque}{e.restricciones.length ? " · " + e.restricciones.join(", ") : ""}</span>
                      </div>
                      <div className="text-[11px] text-[#8A8A98] break-words">
                        Tramo original: {e.tramos_originales.join(" · ")} · {e.acciones_validadas} validadas
                        {e.acciones_provisorias ? " · " + e.acciones_provisorias + " provisorias" : ""}
                      </div>
                      <div className="flex gap-1.5 flex-wrap">
                        {e.cortes.map((k, i) => (
                          <span key={i} className="tg tabular-nums" title={"Desde " + fmtTime(k.en_compilado_s) + " del compilado"}>
                            {cameraLabel(k.camara)} {fmtTime(k.desde_s)}–{fmtTime(k.hasta_s)} → {fmtTime(k.en_compilado_s)}
                          </span>
                        ))}
                      </div>
                    </li>
                  ))}
                </ol>
              </div>
              <p className="text-[10.5px] text-[#6e6e7c]">
                Hay una sola sesión cargada y su fecha está pendiente de confirmar. Incluye las acciones validadas por el cuerpo técnico y, marcadas como provisorias, las
                asignaciones provisorias todavía sin validar; las descartadas y las observaciones sin asignar quedan afuera. En ejercicios en parejas el tramo muestra a los dos
                arqueros. Los cortes y nombres de ejercicio son sugeridos, a confirmar con el cuerpo técnico.
              </p>
            </>
          )}
        </>
      )}
    </section>
  );
}
