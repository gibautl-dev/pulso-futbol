"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { byCameraTime, cameraLabel, currentDecisions, fmtTime, KEEPER_ORDER } from "@/lib/training/logic";
import { A_CONFIRMAR, currentAnnotations, metodologiaDe, tecnicaLabel, type Metodologia } from "@/lib/training/metodologia";
import type { FinalKeeper, Keeper, KeeperLetter, ObservationWithUrls, TrainingState, Validation } from "@/lib/training/types";
import { MetodologiaPanel } from "./MetodologiaPanel";
import { ShareDialog } from "./ShareDialog";
import { CompiladoDiario } from "./CompiladoDiario";

type KeeperFilter = "todos" | KeeperLetter;
type View = "validadas" | "descartadas";

interface LibItem {
  o: ObservationWithUrls;
  v: Validation;
  /** descripción: la corregida por el cuerpo técnico si existe; si no, la sugerida */
  descripcion: string;
  corregida: boolean;
  met: Metodologia;
  /** técnica (glosario de Martín): la cargada por el cuerpo técnico o la sugerida */
  accion: string;
}

const SIN_ACCION = "Sin acción";

function fmtWhen(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString("es-AR", {
    timeZone: "America/Buenos_Aires",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    hourCycle: "h23",
    minute: "2-digit",
  }) + " h (hora de Buenos Aires)";
}

function keeperName(L: FinalKeeper, keepers: Map<string, Keeper>): string {
  if (L === "descartada") return "Descartada";
  return keepers.get(L)?.name ?? L;
}

export function KeeperLibrary({ initialKeeper = "todos", initialClip = null }: { initialKeeper?: KeeperFilter; initialClip?: string | null }) {
  const [data, setData] = useState<TrainingState | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [keeper, setKeeper] = useState<KeeperFilter>(initialKeeper);
  const [accion, setAccion] = useState<string>("todas");
  const [cam, setCam] = useState<string>("todas");
  const [view, setView] = useState<View>("validadas");
  const [selectedId, setSelectedId] = useState<string | null>(initialClip);
  const [slow, setSlow] = useState(false);
  const [shareFor, setShareFor] = useState<KeeperLetter | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const playerRef = useRef<HTMLDivElement | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/entrenamiento/state", { cache: "no-store" });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.message || json?.error || "Error " + res.status);
      setData(json as TrainingState);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }, []);

  useEffect(() => {
    const first = setTimeout(load, 0);
    // los links firmados vencen en 1 h: se renuevan cada 25 min
    const t = setInterval(load, 25 * 60 * 1000);
    return () => {
      clearTimeout(first);
      clearInterval(t);
    };
  }, [load]);

  const obs = useMemo(() => data?.observations ?? [], [data]);
  const keepers = useMemo(() => new Map((data?.keepers ?? []).map((k) => [k.letter, k])), [data]);

  // solo decisiones vigentes (no deshechas)
  const decided = useMemo(() => currentDecisions(data?.validations ?? []), [data]);
  const anns = useMemo(() => currentAnnotations(data?.annotations ?? []), [data]);

  const { validadas, descartadas, pendientes } = useMemo(() => {
    const val: LibItem[] = [];
    const desc: LibItem[] = [];
    let pend = 0;
    for (const o of [...obs].sort(byCameraTime)) {
      const v = decided.get(o.id);
      if (!v) {
        pend++;
        continue;
      }
      const corr = (v.accion_corregida ?? "").trim();
      const met = metodologiaDe(o, anns.get(o.id));
      const it: LibItem = { o, v, descripcion: corr || o.accion || SIN_ACCION, corregida: !!corr, met, accion: tecnicaLabel(met.tecnica) };
      if (v.final_keeper === "descartada") desc.push(it);
      else val.push(it);
    }
    return { validadas: val, descartadas: desc, pendientes: pend };
  }, [obs, decided, anns]);

  const perKeeper = useMemo(() => {
    const out = Object.fromEntries(KEEPER_ORDER.map((L) => [L, 0])) as Record<KeeperLetter, number>;
    for (const it of validadas) out[it.v.final_keeper as KeeperLetter]++;
    return out;
  }, [validadas]);

  // resumen por arquero: conteos por tipo de acción, solo filas validadas
  const summary = useMemo(() => {
    const out = Object.fromEntries(KEEPER_ORDER.map((L) => [L, new Map<string, number>()])) as Record<KeeperLetter, Map<string, number>>;
    for (const it of validadas) {
      const m = out[it.v.final_keeper as KeeperLetter];
      m.set(it.accion, (m.get(it.accion) ?? 0) + 1);
    }
    return out;
  }, [validadas]);

  const cams = useMemo(() => [...new Set(obs.map((o) => o.camara))].sort((a, b) => a.localeCompare(b, "es", { numeric: true })), [obs]);

  const base = view === "descartadas" ? descartadas : validadas;
  const accionOptions = useMemo(() => {
    const pool = view === "descartadas" ? descartadas : keeper === "todos" ? validadas : validadas.filter((it) => it.v.final_keeper === keeper);
    return [...new Set(pool.map((it) => it.accion))].sort((a, b) => a.localeCompare(b, "es"));
  }, [view, keeper, validadas, descartadas]);

  const shown = useMemo(
    () =>
      base.filter(
        (it) =>
          (view === "descartadas" || keeper === "todos" || it.v.final_keeper === keeper) &&
          (accion === "todas" || it.accion === accion) &&
          (cam === "todas" || it.o.camara === cam),
      ),
    [base, view, keeper, accion, cam],
  );

  const allItems = useMemo(() => new Map([...validadas, ...descartadas].map((it) => [it.o.id, it])), [validadas, descartadas]);
  const selected = selectedId ? allItems.get(selectedId) ?? null : null;
  const selectedIdx = selected ? shown.findIndex((it) => it.o.id === selected.o.id) : -1;

  useEffect(() => {
    if (videoRef.current) videoRef.current.playbackRate = slow ? 0.5 : 1;
  }, [slow, selected?.o.clip_url]);

  function open(id: string) {
    setSelectedId(id);
    requestAnimationFrame(() => playerRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
  }

  function step(delta: number) {
    if (selectedIdx < 0 || !shown.length) return;
    const n = (selectedIdx + delta + shown.length) % shown.length;
    setSelectedId(shown[n].o.id);
  }

  function pickKeeper(k: KeeperFilter) {
    setKeeper(k);
    setView("validadas");
    if (accion !== "todas" && !validadas.some((it) => (k === "todos" || it.v.final_keeper === k) && it.accion === accion)) setAccion("todas");
  }

  if (error && !data) return <div className="card p-5 text-[13px] text-[#ffc46b]">No se pudo abrir la videoteca: {error}</div>;
  if (!data) return <p className="text-sm text-[#8A8A98]">Cargando la videoteca…</p>;

  const summaryKeepers = keeper === "todos" ? KEEPER_ORDER : [keeper];

  return (
    <>
      {shareFor && <ShareDialog letter={shareFor} name={keepers.get(shareFor)?.name ?? shareFor} onClose={() => setShareFor(null)} />}
      <div className="flex items-end justify-between gap-3 flex-wrap">
        <div>
          <h1 className="text-[21px] font-bold tracking-tight">Videoteca por arquero</h1>
          <p className="text-[11.5px] text-[#8A8A98] mt-1">
            Clips de entrenamiento ya clasificados por el cuerpo técnico, agrupados por arquero. Solo decisiones vigentes; el criterio final es del cuerpo técnico.
          </p>
        </div>
        <div className="flex gap-2">
          <Link href="/entrenamiento" className="chip">← Resumen</Link>
          <Link href="/entrenamiento/revision" className="chip">Revisión de acciones</Link>
        </div>
      </div>

      {error && <div className="st amb self-start">⚠ {error} · se muestran los últimos datos cargados</div>}

      {/* tarjetas por arquero */}
      <div className="grid gap-3 grid-cols-2 lg:grid-cols-5">
        <button
          className="card p-3 text-left flex flex-col justify-between hover:border-[#c8ff3e] transition"
          style={keeper === "todos" && view === "validadas" ? { borderColor: "var(--lime)", boxShadow: "0 0 0 1px var(--lime)" } : undefined}
          onClick={() => pickKeeper("todos")}
        >
          <div className="text-[12.5px] font-semibold">Todos los arqueros</div>
          <div>
            <div className="text-[24px] font-extrabold tabular-nums text-[#c8ff3e]">{validadas.length}</div>
            <div className="text-[10.5px] text-[#8A8A98]">acciones validadas</div>
          </div>
        </button>
        {KEEPER_ORDER.map((L) => {
          const k = keepers.get(L);
          const on = keeper === L && view === "validadas";
          return (
            <div key={L} className="relative">
            <button
              className="card overflow-hidden text-left hover:border-[#c8ff3e] transition w-full"
              style={on ? { borderColor: "var(--lime)", boxShadow: "0 0 0 1px var(--lime)" } : undefined}
              onClick={() => pickKeeper(L)}
              aria-pressed={on}
            >
              <div className="flex items-stretch">
                <div className="w-[62px] h-[92px] bg-[#0e0e12] flex-none">
                  {k?.photo_url && <img src={k.photo_url} alt={k.name} className="w-full h-full object-cover" />}
                </div>
                <div className="p-2.5 flex flex-col justify-between min-w-0">
                  <div className="text-[10px] text-[#6e6e7c]">Arquero {L}</div>
                  <div>
                    <div className="text-[22px] font-extrabold tabular-nums leading-none">{perKeeper[L]}</div>
                    <div className="text-[10.5px] text-[#8A8A98]">validadas</div>
                  </div>
                  <div className="text-[12px] font-semibold leading-tight">{k?.name ?? L}</div>
                </div>
              </div>
            </button>
            <button
              className="chip absolute right-1.5 bottom-1.5 !py-0.5 !px-2 text-[10.5px]"
              onClick={() => setShareFor(L)}
              title={"Compartir un link con " + (k?.name ?? L)}
              data-testid={"share-btn-" + L}
            >
              Compartir
            </button>
            </div>
          );
        })}
      </div>
      <CompiladoDiario initialKeeper={keeper} />

      <p className="text-[10.5px] text-[#6e6e7c] -mt-1">
        Conteos de acciones validadas, sin depurar duplicados entre cámaras. {pendientes} observaciones sin decisión del cuerpo técnico no aparecen acá.
        {data.tareaDatos?.length ? " " + data.tareaDatos.length + " servicios quedan fuera: son dato de la tarea, no acción técnica del arquero." : ""}
        Fotos de referencia provisorias.
      </p>

      {/* reproductor */}
      {selected && (
        <div ref={playerRef} className="card overflow-hidden scroll-mt-4" data-testid="lib-player">
          <div className="px-4 py-2.5 flex items-center gap-2 flex-wrap border-b border-[#24242e]">
            <span className={"st " + (selected.v.final_keeper === "descartada" ? "amb" : "lime")}>
              {selected.v.final_keeper === "descartada" ? "Descartada" : keeperName(selected.v.final_keeper, keepers)}
            </span>
            <span className="tg">{cameraLabel(selected.o.camara)}</span>
            <span className="text-[13px] font-semibold">{selected.accion}{selected.met.variante ? " · " + selected.met.variante : ""}</span>
            {!selected.met.confirmado && <span className="st amb">{A_CONFIRMAR}</span>}
            <span className="text-[11.5px] text-[#8A8A98] tabular-nums">
              {fmtTime(selected.o.observacion_s)} del archivo · {selected.o.id}
            </span>
            <span className="ml-auto flex gap-1.5 items-center">
              {selectedIdx >= 0 && (
                <>
                  <button className="chip" onClick={() => step(-1)} title="Clip anterior">← Anterior</button>
                  <span className="text-[11px] text-[#8A8A98] tabular-nums">{selectedIdx + 1} / {shown.length}</span>
                  <button className="chip" onClick={() => step(1)} title="Clip siguiente">Siguiente →</button>
                </>
              )}
              <button className={"chip" + (slow ? " on" : "")} onClick={() => setSlow((s) => !s)}>Cámara lenta</button>
              <button className="chip" onClick={() => setSelectedId(null)}>Cerrar</button>
            </span>
          </div>
          <div className="grid xl:grid-cols-[minmax(0,1.7fr)_minmax(280px,1fr)]">
            <div className="relative bg-black aspect-video">
              {selected.o.clip_url ? (
                <video
                  ref={videoRef}
                  key={selected.o.clip_url}
                  src={selected.o.clip_url}
                  poster={selected.o.thumb_url}
                  autoPlay
                  muted
                  loop
                  playsInline
                  controls
                  preload="auto"
                  className="w-full h-full object-contain"
                  onLoadedMetadata={(e) => (e.currentTarget.playbackRate = slow ? 0.5 : 1)}
                />
              ) : (
                <div className="absolute inset-0 grid place-items-center text-[#8A8A98] text-sm">Clip no disponible</div>
              )}
              {selected.o.is_simultaneous && selected.o.side && (
                <div
                  className="absolute top-0 bottom-0 w-1/2 pointer-events-none"
                  style={{
                    [selected.o.side === "izquierda" ? "left" : "right"]: 0,
                    boxShadow: "inset 0 0 0 3px rgba(200,255,62,.85)",
                  }}
                >
                  <span className="absolute top-2 left-2 text-[11px] font-bold px-2.5 py-1 rounded-full bg-[#c8ff3e] text-[#0e0e12]">Mirá la {selected.o.side} de la imagen</span>
                </div>
              )}
              <span className="absolute bottom-12 right-2 tg lav pointer-events-none">5 s · repetición automática{slow ? " · 0,5×" : ""}</span>
            </div>
            <div className="p-4 grid gap-2 text-[12.5px] content-start border-t xl:border-t-0 xl:border-l border-[#24242e]">
              <Meta label="Arquero" value={keeperName(selected.v.final_keeper, keepers)} />
              <Meta label="Cámara" value={cameraLabel(selected.o.camara) + " · archivo camara_" + selected.o.camara + ".mp4"} />
              <Meta label="Segundo en el video original" value={fmtTime(selected.o.observacion_s) + " (" + selected.o.observacion_s + " s)"} />
              <Meta
                label="Descripción de la acción"
                value={selected.descripcion + (selected.corregida ? " (corregida por el cuerpo técnico; sugerida: " + (selected.o.accion ?? "—") + ")" : " (sugerida)")}
              />
              <Meta label="Tarea (sugerida)" value={selected.o.tipo_tarea} />
              <MetodologiaPanel key={selected.o.id + ":" + (selected.met.anotacion?.id ?? "s")} o={selected.o} met={selected.met} onSaved={() => void load()} />
              {selected.o.detalle && <Meta label="Detalle" value={selected.o.detalle} />}
              <Meta label="Validó" value={selected.v.validated_by} />
              <Meta label="Cuándo" value={fmtWhen(selected.v.validated_at)} />
              <div className="flex gap-2 mt-2 flex-wrap">
                <Link href={"/entrenamiento/revision?obs=" + encodeURIComponent(selected.o.id)} className="cta">
                  Corregir en revisión
                </Link>
              </div>
              <p className="text-[10.5px] text-[#6e6e7c]">Abre esta acción en la revisión para cambiar el arquero o la acción. Queda registro de la decisión anterior.</p>
            </div>
          </div>
        </div>
      )}

      {/* filtros */}
      <div className="card p-3 flex flex-col gap-2">
        <div className="flex gap-2 flex-wrap items-center">
          <span className="text-[11px] text-[#8A8A98] w-[62px]">Arquero</span>
          <button className={"chip" + (keeper === "todos" && view === "validadas" ? " on" : "")} onClick={() => pickKeeper("todos")}>Todos</button>
          {KEEPER_ORDER.map((L) => (
            <button key={L} className={"chip" + (keeper === L && view === "validadas" ? " on" : "")} onClick={() => pickKeeper(L)}>
              {keepers.get(L)?.name ?? L} ({perKeeper[L]})
            </button>
          ))}
          <button
            className={"chip ml-auto" + (view === "descartadas" ? " on" : "")}
            onClick={() => {
              setView((v) => (v === "descartadas" ? "validadas" : "descartadas"));
              setAccion("todas");
            }}
          >
            Descartadas ({descartadas.length})
          </button>
        </div>
        <div className="flex gap-2 flex-wrap items-center">
          <span className="text-[11px] text-[#8A8A98] w-[62px]">Técnica</span>
          <button className={"chip" + (accion === "todas" ? " on" : "")} onClick={() => setAccion("todas")}>Todas</button>
          {accionOptions.map((a) => (
            <button key={a} className={"chip" + (accion === a ? " on" : "")} onClick={() => setAccion(a)}>
              {a} ({base.filter((it) => (view === "descartadas" || keeper === "todos" || it.v.final_keeper === keeper) && it.accion === a).length})
            </button>
          ))}
        </div>
        <div className="flex gap-2 flex-wrap items-center">
          <span className="text-[11px] text-[#8A8A98] w-[62px]">Cámara</span>
          <button className={"chip" + (cam === "todas" ? " on" : "")} onClick={() => setCam("todas")}>Todas</button>
          {cams.map((c) => (
            <button key={c} className={"chip" + (cam === c ? " on" : "")} onClick={() => setCam(c)}>{cameraLabel(c)}</button>
          ))}
        </div>
      </div>

      {/* grilla */}
      <div>
        <div className="flex items-baseline gap-2 mb-2 flex-wrap">
          <h2 className="text-[15px] font-bold">
            {view === "descartadas" ? "Acciones descartadas" : keeper === "todos" ? "Todos los arqueros" : keepers.get(keeper)?.name ?? keeper}
          </h2>
          <span className="text-[11.5px] text-[#8A8A98]">{shown.length} {shown.length === 1 ? "clip" : "clips"}</span>
          {view === "descartadas" && <span className="text-[11px] text-[#ffc46b]">Marcadas por el cuerpo técnico como «no es una acción».</span>}
        </div>
        {shown.length === 0 ? (
          <div className="card p-5 text-[13px] text-[#a9a9b6]">No hay clips con estos filtros.</div>
        ) : (
          <div className="grid gap-2.5 grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5" data-testid="lib-grid">
            {shown.map((it) => {
              const k = it.v.final_keeper === "descartada" ? null : keepers.get(it.v.final_keeper);
              const on = selectedId === it.o.id;
              return (
                <button
                  key={it.o.id}
                  onClick={() => open(it.o.id)}
                  className="card overflow-hidden text-left hover:border-[#c8ff3e] transition"
                  style={on ? { borderColor: "var(--lime)", boxShadow: "0 0 0 1px var(--lime)" } : undefined}
                  title="Reproducir clip"
                >
                  <div className="relative aspect-video bg-black">
                    {it.o.thumb_url && <img src={it.o.thumb_url} alt={it.o.id} loading="lazy" className="w-full h-full object-cover" />}
                    <span className="absolute bottom-1 left-1 text-[10px] bg-black/70 px-1 rounded tabular-nums">
                      {it.o.camara} · {fmtTime(it.o.observacion_s)}
                    </span>
                    {it.o.is_simultaneous && <span className="absolute top-1 right-1 text-[10px] bg-black/70 px-1 rounded">⧉</span>}
                    <span className="absolute inset-0 grid place-items-center opacity-0 hover:opacity-100 transition">
                      <span className="w-9 h-9 rounded-full bg-[#c8ff3e] text-[#0e0e12] grid place-items-center text-[14px] font-bold">▶</span>
                    </span>
                  </div>
                  <div className="p-2">
                    <div className="text-[11.5px] font-semibold leading-tight line-clamp-2">
                      {it.accion}
                      {it.met.variante ? " · " + it.met.variante : ""}
                      {it.met.confirmado ? " ✓" : " ·sug."}
                    </div>
                    <div className="text-[10px] text-[#6e6e7c] leading-tight truncate" title={it.descripcion}>{it.descripcion}{it.corregida ? " ✎" : ""}</div>
                    <div className="text-[10.5px] text-[#8A8A98] mt-0.5 truncate">
                      {k ? k.name : "Descartada"} · {cameraLabel(it.o.camara)}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        )}
        <p className="text-[10.5px] text-[#6e6e7c] mt-2">⧉ = instante simultáneo (dos arqueros a la vez) · ✎ = descripción corregida por el cuerpo técnico · ✓ = técnica cargada por el cuerpo técnico · sug. = técnica sugerida, a confirmar con Martín.</p>
      </div>

      {/* resumen por arquero */}
      <div>
        <div className="flex items-baseline gap-2 flex-wrap">
          <h2 className="text-[15px] font-bold">Resumen por arquero</h2>
          <span className="text-[10.5px] text-[#ffc46b]">Por técnica (glosario de Martín; las sugeridas están a confirmar) · sin depurar duplicados entre cámaras · solo acciones validadas, sin descartadas</span>
        </div>
        <div className="grid gap-3 mt-2 sm:grid-cols-2 xl:grid-cols-4">
          {summaryKeepers.map((L) => {
            const k = keepers.get(L);
            const rows = [...summary[L].entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "es"));
            return (
              <div key={L} className="card p-3">
                <div className="flex items-center gap-2 mb-2">
                  <div className="w-[30px] h-[42px] rounded overflow-hidden bg-[#0e0e12] flex-none">
                    {k?.photo_url && <img src={k.photo_url} alt={k.name} className="w-full h-full object-cover" />}
                  </div>
                  <div className="min-w-0">
                    <div className="text-[12.5px] font-semibold leading-tight truncate">{k?.name ?? L}</div>
                    <div className="text-[10.5px] text-[#8A8A98]">{perKeeper[L]} acciones validadas</div>
                  </div>
                </div>
                {rows.length === 0 ? (
                  <p className="text-[11.5px] text-[#6e6e7c]">Sin acciones validadas.</p>
                ) : (
                  <table className="w-full text-[11.5px]">
                    <tbody>
                      {rows.map(([a, n]) => (
                        <tr key={a} className="border-t border-[#24242e]">
                          <td className="py-1 pr-2">{a}</td>
                          <td className="text-right tabular-nums w-[36px]">{n}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </>
  );
}

function Meta({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div className="text-[10.5px] uppercase tracking-wide text-[#8A8A98]">{label}</div>
      <div>{value}</div>
    </div>
  );
}
