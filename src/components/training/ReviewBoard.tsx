"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  buildBatches,
  cameraLabel,
  currentDecisions,
  fmtTime,
  fullList,
  KEEPER_ORDER,
  median,
  perKeeperCounts,
  priorityList,
  progress,
  testSample,
  type Batch,
} from "@/lib/training/logic";
import type { FinalKeeper, Keeper, KeeperLetter, ObservationWithUrls, TrainingState, Validation } from "@/lib/training/types";
import { A_CONFIRMAR, bloqueLabel, sugerir, tecnicaLabel } from "@/lib/training/metodologia";

type Mode = "cola" | "tandas" | "prueba" | "todas";
interface UndoEntry {
  validationIds: number[];
  obsIds: string[];
  wasTest: boolean;
}
interface TestRun {
  runId: string;
  ids: string[];
  idx: number;
  startedAt: number;
  finishedAt: number | null;
  skipped: number;
}

const NAME_KEY = "pf_entrenamiento_revisor";
const TEST_KEY = "pf_entrenamiento_prueba20";

function uuid(): string {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : "xxxxxxxx-xxxx-4xxx-8xxx-xxxxxxxxxxxx".replace(/x/g, () => Math.floor(Math.random() * 16).toString(16));
}

function finalLabel(v: FinalKeeper | null | undefined, keepers: Map<string, Keeper>): string {
  if (!v) return "—";
  if (v === "descartada") return "Descartada";
  return keepers.get(v)?.name ?? v;
}

// initialObs: enlace desde la videoteca (/entrenamiento/revision?obs=OBS-xxx) para corregir esa acción
export function ReviewBoard({ initialObs = null }: { initialObs?: string | null }) {
  const [data, setData] = useState<TrainingState | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [name, setName] = useState<string>("");
  const [nameDraft, setNameDraft] = useState("");
  const [mode, setMode] = useState<Mode>("cola");
  const [includeAsignadas, setIncludeAsignadas] = useState(false);
  const [skipped, setSkipped] = useState<string[]>([]);
  const [override, setOverride] = useState<string | null>(initialObs);
  const [undoStack, setUndoStack] = useState<UndoEntry[]>([]);
  const [accionDraft, setAccionDraft] = useState<string | null>(null);
  const [slow, setSlow] = useState(false);
  const [test, setTest] = useState<TestRun | null>(null);
  const [batchKey, setBatchKey] = useState<string | null>(null);
  const [excluded, setExcluded] = useState<string[]>([]);
  const [previewId, setPreviewId] = useState<string | null>(null);
  const [filterCam, setFilterCam] = useState<string>("todas");
  const [flash, setFlash] = useState<string | null>(null);
  const shownAt = useRef<number>(Date.now());
  const batchOpenedAt = useRef<number>(Date.now());
  const videoRef = useRef<HTMLVideoElement | null>(null);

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
    load();
    const saved = typeof window !== "undefined" ? localStorage.getItem(NAME_KEY) : null;
    if (saved) setName(saved);
    // los links firmados vencen en 1 h: se renuevan cada 25 min
    const t = setInterval(load, 25 * 60 * 1000);
    return () => clearInterval(t);
  }, [load]);

  const obs = useMemo(() => data?.observations ?? [], [data]);
  const validations = useMemo(() => data?.validations ?? [], [data]);
  const keepers = useMemo(() => new Map((data?.keepers ?? []).map((k) => [k.letter, k])), [data]);
  const byId = useMemo(() => new Map(obs.map((o) => [o.id, o])), [obs]);
  const decided = useMemo(() => currentDecisions(validations), [validations]);
  const stats = useMemo(() => progress(obs, validations), [obs, validations]);
  const perKeeper = useMemo(() => perKeeperCounts(validations), [validations]);
  const accionOptions = useMemo(() => [...new Set(obs.map((o) => o.accion).filter(Boolean) as string[])].sort(), [obs]);

  const queue = useMemo(() => {
    const base = (includeAsignadas ? fullList(obs) : priorityList(obs)).filter((o) => !decided.has(o.id));
    const sk = new Set(skipped);
    return [...base.filter((o) => !sk.has(o.id)), ...base.filter((o) => sk.has(o.id))];
  }, [obs, decided, includeAsignadas, skipped]);

  const batches = useMemo(() => buildBatches(obs, decided), [obs, decided]);
  const batch: Batch | null = batches.find((b) => b.key === batchKey) ?? null;

  let item: ObservationWithUrls | null = null;
  let editing = false;
  if (mode === "prueba" && test && !test.finishedAt) item = byId.get(test.ids[test.idx]) ?? null;
  else if (mode === "cola") {
    if (override) {
      item = byId.get(override) ?? null;
      editing = !!item && decided.has(item.id);
    } else item = queue[0] ?? null;
  }
  const itemId = item?.id ?? null;

  useEffect(() => {
    shownAt.current = Date.now();
    setAccionDraft(null);
  }, [itemId]);

  useEffect(() => {
    if (videoRef.current) videoRef.current.playbackRate = slow ? 0.5 : 1;
  }, [slow, itemId]);

  const partner = useMemo(() => {
    if (!item || !item.is_simultaneous) return null;
    return obs.find((o) => o.id !== item!.id && o.camara === item!.camara && o.observacion_s === item!.observacion_s) ?? null;
  }, [item, obs]);

  function showFlash(msg: string) {
    setFlash(msg);
    setTimeout(() => setFlash(null), 1600);
  }

  async function postValidations(items: Record<string, unknown>[]): Promise<Validation[] | null> {
    setSaving(true);
    try {
      const res = await fetch("/api/entrenamiento/validate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ validated_by: name, items }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error || "Error " + res.status);
      const created = json.created as Validation[];
      setData((d) => (d ? { ...d, validations: [...d.validations, ...created] } : d));
      return created;
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      return null;
    } finally {
      setSaving(false);
    }
  }

  async function decide(final: FinalKeeper) {
    if (!item || saving || !name) return;
    const inTest = mode === "prueba" && !!test && !test.finishedAt;
    const created = await postValidations([
      {
        observation_id: item.id,
        final_keeper: final,
        accion_corregida: accionDraft ?? (decided.get(item.id)?.accion_corregida ?? null),
        decision_ms: Date.now() - shownAt.current,
        method: "individual",
        test_run_id: inTest ? test!.runId : null,
      },
    ]);
    if (!created) return;
    setUndoStack((s) => [...s, { validationIds: created.map((c) => c.id), obsIds: [item!.id], wasTest: inTest }]);
    setSkipped((s) => s.filter((x) => x !== item!.id));
    if (override) setOverride(null);
    if (inTest) advanceTest(false);
    showFlash(final === "descartada" ? "Descartada · guardado" : "Guardado: " + finalLabel(final, keepers));
  }

  function advanceTest(wasSkip: boolean) {
    setTest((t) => {
      if (!t) return t;
      const idx = t.idx + 1;
      const next = { ...t, idx, skipped: t.skipped + (wasSkip ? 1 : 0), finishedAt: idx >= t.ids.length ? Date.now() : null };
      return next;
    });
  }

  function skip() {
    if (!item) return;
    if (mode === "prueba" && test && !test.finishedAt) {
      advanceTest(true);
      return;
    }
    if (override) {
      setOverride(null);
      return;
    }
    setSkipped((s) => [...s.filter((x) => x !== item!.id), item!.id]);
  }

  async function undo() {
    const last = undoStack[undoStack.length - 1];
    if (!last || saving) return;
    setSaving(true);
    try {
      const res = await fetch("/api/entrenamiento/undo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids: last.validationIds }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error || "Error " + res.status);
      const ids = new Set(last.validationIds);
      setData((d) => (d ? { ...d, validations: d.validations.map((v) => (ids.has(v.id) ? { ...v, undone: true } : v)) } : d));
      setUndoStack((s) => s.slice(0, -1));
      if (last.wasTest && mode === "prueba") {
        setTest((t) => (t ? { ...t, idx: Math.max(0, t.idx - 1), finishedAt: null } : t));
      } else if (last.obsIds.length === 1) {
        setMode("cola");
        setOverride(last.obsIds[0]);
      }
      showFlash("Deshecho");
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setSaving(false);
    }
  }

  function startTest() {
    const ids = testSample(obs).map((o) => o.id);
    setTest({ runId: uuid(), ids, idx: 0, startedAt: Date.now(), finishedAt: null, skipped: 0 });
    setMode("prueba");
  }

  async function confirmBatch() {
    if (!batch || saving || !name) return;
    const ex = new Set(excluded);
    const chosen = batch.items.filter((o) => !ex.has(o.id));
    if (!chosen.length) return;
    const batchId = uuid();
    const per = Math.round((Date.now() - batchOpenedAt.current) / chosen.length);
    const created = await postValidations(
      chosen.map((o) => ({ observation_id: o.id, final_keeper: batch.arquero, decision_ms: per, method: "tanda", batch_id: batchId })),
    );
    if (!created) return;
    setUndoStack((s) => [...s, { validationIds: created.map((c) => c.id), obsIds: chosen.map((o) => o.id), wasTest: false }]);
    setBatchKey(null);
    setExcluded([]);
    showFlash(chosen.length + " confirmadas como " + finalLabel(batch.arquero, keepers));
  }

  // Teclado: 1–4 = A–D, 0 = descartar, S = saltar, Z = deshacer, E = corregir acción, L = cámara lenta
  const keyHandler = useRef<(e: KeyboardEvent) => void>(() => {});
  keyHandler.current = (e: KeyboardEvent) => {
    const t = e.target as HTMLElement | null;
    if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable)) return;
    if (e.metaKey || e.altKey) return;
    if ((e.ctrlKey && e.key.toLowerCase() === "z") || (!e.ctrlKey && e.key.toLowerCase() === "z")) {
      e.preventDefault();
      undo();
      return;
    }
    if (e.ctrlKey) return;
    if (mode === "tandas" && e.key === "Enter") {
      e.preventDefault();
      confirmBatch();
      return;
    }
    if (!item) return;
    const n = ["1", "2", "3", "4"].indexOf(e.key);
    if (n >= 0) {
      e.preventDefault();
      decide(KEEPER_ORDER[n]);
    } else if (e.key === "0") {
      e.preventDefault();
      decide("descartada");
    } else if (e.key.toLowerCase() === "s" || e.key === "ArrowRight") {
      e.preventDefault();
      skip();
    } else if (e.key.toLowerCase() === "e") {
      e.preventDefault();
      setAccionDraft((d) => (d === null ? item!.accion ?? "" : d));
    } else if (e.key.toLowerCase() === "l") {
      setSlow((s) => !s);
    }
  };
  useEffect(() => {
    const h = (e: KeyboardEvent) => keyHandler.current(e);
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, []);

  // ---------- render ----------
  if (error && !data) {
    return <div className="card p-5 text-[13px] text-[#ffc46b]">No se pudo abrir la revisión: {error}</div>;
  }
  if (!data) return <p className="text-sm text-[#8A8A98]">Cargando observaciones…</p>;

  if (!name) {
    return (
      <div className="card p-6 max-w-[460px]">
        <h2 className="text-[17px] font-bold">¿Quién revisa?</h2>
        <p className="text-[12px] text-[#8A8A98] mt-1">
          Tu nombre queda en cada decisión (quién y cuándo). Se guarda en este navegador, lo escribís una sola vez.
        </p>
        <form
          className="mt-4 flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            const v = nameDraft.trim().slice(0, 60);
            if (!v) return;
            localStorage.setItem(NAME_KEY, v);
            setName(v);
          }}
        >
          <div className="search flex-1">
            <input autoFocus value={nameDraft} onChange={(e) => setNameDraft(e.target.value)} placeholder="Ej.: Martín" />
          </div>
          <button className="cta" type="submit">Empezar</button>
        </form>
      </div>
    );
  }

  const testDone = test?.finishedAt ? test : null;

  return (
    <>
      <div className="flex items-end justify-between gap-3 flex-wrap">
        <div>
          <h1 className="text-[21px] font-bold tracking-tight">Revisión de acciones</h1>
          <p className="text-[11.5px] text-[#8A8A98] mt-1">
            Asigná cada acción a su arquero. Las sugerencias son de ChatGPT y no están validadas: el criterio final es del cuerpo técnico.
          </p>
        </div>
        <div className="flex items-center gap-2 text-[11.5px] text-[#8A8A98]">
          <Link href="/entrenamiento/arqueros" className="chip">Videoteca por arquero</Link>
          Revisa: <b className="text-[#ededf2]">{name}</b>
          <button
            className="chip"
            onClick={() => {
              localStorage.removeItem(NAME_KEY);
              setName("");
              setNameDraft("");
            }}
          >
            Cambiar
          </button>
        </div>
      </div>

      <ProgressPanel stats={stats} perKeeper={perKeeper} keepers={keepers} />

      <div className="flex gap-2 flex-wrap items-center">
        {(
          [
            ["cola", "Cola prioritaria (" + stats.priorityPending + ")"],
            ["tandas", "Tandas (" + batches.length + ")"],
            ["prueba", "Prueba de 20 acciones"],
            ["todas", "Todas / corregir"],
          ] as [Mode, string][]
        ).map(([m, label]) => (
          <button
            key={m}
            className={"chip" + (mode === m ? " on" : "")}
            onClick={() => {
              setMode(m);
              if (m !== "cola") setOverride(null);
            }}
          >
            {label}
          </button>
        ))}
        <span className="ml-auto flex items-center gap-2">
          <button className="chip" disabled={!undoStack.length || saving} onClick={undo} title="Tecla Z">
            ↶ Deshacer última {undoStack.length ? "(" + undoStack.length + ")" : ""}
          </button>
          {flash && <span className="st lime">{flash}</span>}
          {saving && <span className="st lav">Guardando…</span>}
        </span>
      </div>
      {error && <div className="st amb self-start">⚠ {error}</div>}

      {mode === "cola" && (
        <label className="flex items-center gap-2 text-[11.5px] text-[#8A8A98] -mt-1">
          <input type="checkbox" checked={includeAsignadas} onChange={(e) => setIncludeAsignadas(e.target.checked)} />
          Incluir al final las 45 asignadas provisorias (también sin validar)
        </label>
      )}

      {mode === "prueba" && !test && (
        <div className="card p-5 max-w-[640px]">
          <h2 className="text-[16px] font-bold">Prueba de 20 acciones</h2>
          <p className="text-[12px] text-[#a9a9b6] mt-2 leading-relaxed">
            Toma una muestra fija de 20 acciones repartidas en la cola prioritaria (las 4 cámaras y todos los ejercicios) y mide el tiempo real de
            revisión. Al final ves el tiempo total, la mediana por acción y cuántas sugerencias se aceptaron. La meta de 2 a 5 minutos por sesión es
            algo a validar con esta prueba.
          </p>
          <button className="cta mt-4" onClick={startTest}>Empezar prueba</button>
        </div>
      )}

      {mode === "prueba" && testDone && <TestResult test={testDone} validations={validations} onRestart={startTest} onClose={() => setTest(null)} />}

      {(mode === "cola" || (mode === "prueba" && test && !test.finishedAt)) &&
        (item ? (
          <div className="grid gap-4 xl:grid-cols-[minmax(0,1.6fr)_minmax(300px,1fr)]">
            <div className="card overflow-hidden">
              <div className="px-4 py-2.5 flex items-center gap-2 flex-wrap border-b border-[#24242e]">
                {mode === "prueba" && test && <span className="st lime">Prueba · {test.idx + 1} / {test.ids.length}</span>}
                {editing && <span className="st amb">Corrigiendo una acción ya decidida</span>}
                <span className="tg">{cameraLabel(item.camara)}</span>
                <span className="text-[13px] font-semibold">{item.tipo_tarea}</span>
                <span className="text-[11.5px] text-[#8A8A98] tabular-nums">
                  {fmtTime(item.observacion_s)} del archivo · {item.id}
                </span>
                <span className="ml-auto flex gap-1.5">
                  <button className={"chip" + (slow ? " on" : "")} onClick={() => setSlow((s) => !s)} title="Tecla L">
                    Cámara lenta
                  </button>
                </span>
              </div>
              <div className="relative bg-black aspect-video">
                {item.clip_url ? (
                  <video
                    ref={videoRef}
                    key={item.clip_url}
                    src={item.clip_url}
                    autoPlay
                    muted
                    loop
                    playsInline
                    preload="auto"
                    className="w-full h-full object-contain"
                    onLoadedMetadata={(e) => (e.currentTarget.playbackRate = slow ? 0.5 : 1)}
                  />
                ) : (
                  <div className="absolute inset-0 grid place-items-center text-[#8A8A98] text-sm">Clip no disponible</div>
                )}
                {item.is_simultaneous && item.side && (
                  <div
                    className="absolute top-0 bottom-0 w-1/2 pointer-events-none"
                    style={{
                      [item.side === "izquierda" ? "left" : "right"]: 0,
                      boxShadow: "inset 0 0 0 3px rgba(200,255,62,.85)",
                      background: "rgba(200,255,62,.06)",
                    }}
                  >
                    <span className="absolute top-2 left-2 text-[11px] font-bold px-2.5 py-1 rounded-full bg-[#c8ff3e] text-[#0e0e12]">Mirá la {item.side} de la imagen</span>
                  </div>
                )}
                <span className="absolute bottom-2 right-2 tg lav">5 s · repetición automática</span>
              </div>
              <div className="px-4 py-3 grid gap-1.5 text-[12.5px]">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-[#8A8A98]">Acción:</span>
                  {accionDraft === null ? (
                    <>
                      <b>{decided.get(item.id)?.accion_corregida ?? item.accion ?? "—"}</b>
                      <button className="chip" onClick={() => setAccionDraft(decided.get(item!.id)?.accion_corregida ?? item!.accion ?? "")} title="Tecla E">
                        Corregir acción
                      </button>
                    </>
                  ) : (
                    <span className="flex items-center gap-2 flex-1 min-w-[240px]">
                      <span className="search flex-1">
                        <input
                          autoFocus
                          list="pf-acciones"
                          value={accionDraft}
                          onChange={(e) => setAccionDraft(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === "Escape") setAccionDraft(null);
                            if (e.key === "Enter") (e.target as HTMLInputElement).blur();
                          }}
                        />
                      </span>
                      <datalist id="pf-acciones">
                        {accionOptions.map((a) => (
                          <option key={a} value={a} />
                        ))}
                      </datalist>
                      <span className="text-[11px] text-[#8A8A98]">se guarda con el arquero que elijas</span>
                    </span>
                  )}
                </div>
                {(() => {
                  const sg = sugerir(item);
                  return (
                    <div className="text-[11.5px] text-[#a9a9b6]">
                      <span className="text-[#8A8A98]">Metodología:</span> {bloqueLabel(sg.bloque)} · {tecnicaLabel(sg.tecnica)}
                      {sg.variante ? " · " + sg.variante : ""}
                      {sg.restricciones.length ? " · restricciones: " + sg.restricciones.join(", ") : ""}{" "}
                      <span className="text-[#ffc46b]">({A_CONFIRMAR})</span>
                    </div>
                  );
                })()}
                {item.detalle && (
                  <div>
                    <span className="text-[#8A8A98]">Detalle:</span> {item.detalle}
                  </div>
                )}
                {item.is_simultaneous && (
                  <div className="st amb self-start">
                    Simultánea: dos arqueros en este instante. Esta fila es «{item.detalle || item.side || "sin carril"}»
                    {partner?.arquero ? " · la otra fila sugiere a " + finalLabel(partner.arquero, keepers) : ""}. Se revisa una por una.
                  </div>
                )}
              </div>
            </div>

            <div className="flex flex-col gap-3">
              <div className="card p-4">
                <div className="text-[11px] font-semibold tracking-wide text-[#8A8A98] uppercase">Sugerencia</div>
                {item.arquero ? (
                  <div className="mt-1.5">
                    <div className="text-[15px] font-bold">
                      {KEEPER_ORDER.indexOf(item.arquero) + 1} · {finalLabel(item.arquero, keepers)}
                    </div>
                    <div className="text-[11.5px] text-[#8A8A98] mt-1">
                      {item.fuente ?? "ChatGPT"} · estado «{item.estado}» · sin validar
                      {item.rasgo_referencia ? " · rasgo: " + item.rasgo_referencia : ""}
                    </div>
                  </div>
                ) : (
                  <div className="mt-1.5 text-[13px] text-[#a9a9b6]">Sin sugerencia: elegí mirando el clip.</div>
                )}
                {editing && decided.get(item.id) && (
                  <div className="text-[11.5px] text-[#ffc46b] mt-2">
                    Decisión vigente: {finalLabel(decided.get(item.id)!.final_keeper, keepers)} ({decided.get(item.id)!.validated_by}). La nueva la reemplaza y
                    queda registro de las dos.
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2">
                {KEEPER_ORDER.map((L, i) => {
                  const k = keepers.get(L);
                  const sug = item!.arquero === L;
                  return (
                    <button
                      key={L}
                      disabled={saving}
                      onClick={() => decide(L)}
                      className="card text-left overflow-hidden transition hover:border-[#c8ff3e] disabled:opacity-60"
                      style={sug ? { borderColor: "var(--lime)", boxShadow: "0 0 0 1px var(--lime), 0 10px 30px rgba(0,0,0,.35)" } : undefined}
                    >
                      <div className="flex items-stretch">
                        <div className="w-[64px] h-[88px] bg-[#0e0e12] flex-none">
                          {k?.photo_url && <img src={k.photo_url} alt={k.name} className="w-full h-full object-cover" />}
                        </div>
                        <div className="p-2.5 flex flex-col justify-between min-w-0">
                          <div className="flex items-center gap-1.5">
                            <kbd className="text-[11px] font-bold px-1.5 py-0.5 rounded bg-[#24242e] text-[#c8ff3e]">{i + 1}</kbd>
                            {sug && <span className="tg">sugerido</span>}
                          </div>
                          <div className="text-[12.5px] font-semibold leading-tight">{k?.name ?? L}</div>
                          <div className="text-[10px] text-[#6e6e7c]">Arquero {L}</div>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
              <button disabled={saving} onClick={() => decide("descartada")} className="chip justify-center py-2.5" style={{ borderRadius: 10 }}>
                <kbd className="text-[11px] font-bold px-1.5 rounded bg-[#24242e]">0</kbd> No es una acción / descartar
              </button>
              <div className="flex gap-2">
                <button className="chip flex-1 justify-center" onClick={skip} title="Tecla S o →">
                  Saltar (S)
                </button>
                <button className="chip flex-1 justify-center" disabled={!undoStack.length} onClick={undo} title="Tecla Z">
                  Deshacer (Z)
                </button>
              </div>
              <p className="text-[10.5px] text-[#6e6e7c] leading-relaxed">
                Teclas: 1–4 eligen arquero (A–D) · 0 descarta · S salta · Z deshace · E corrige la acción · L cámara lenta. Al elegir se guarda y pasa a
                la siguiente. Fotos de referencia provisorias.
              </p>
            </div>
          </div>
        ) : (
          mode === "cola" && (
            <div className="card p-6 text-[13px]">
              No quedan acciones pendientes en esta cola. Podés corregir cualquiera desde «Todas / corregir».
            </div>
          )
        ))}

      {mode === "tandas" && (
        <BatchPanel
          batches={batches}
          batch={batch}
          keepers={keepers}
          excluded={excluded}
          previewId={previewId}
          byId={byId}
          saving={saving}
          onPick={(k) => {
            setBatchKey(k);
            setExcluded([]);
            setPreviewId(null);
            batchOpenedAt.current = Date.now();
          }}
          onToggle={(id) => setExcluded((ex) => (ex.includes(id) ? ex.filter((x) => x !== id) : [...ex, id]))}
          onPreview={setPreviewId}
          onConfirm={confirmBatch}
        />
      )}

      {mode === "todas" && (
        <AllTable
          obs={obs}
          decided={decided}
          keepers={keepers}
          filterCam={filterCam}
          setFilterCam={setFilterCam}
          onOpen={(id) => {
            setOverride(id);
            setMode("cola");
          }}
        />
      )}
    </>
  );
}

function ProgressPanel({
  stats,
  perKeeper,
  keepers,
}: {
  stats: ReturnType<typeof progress>;
  perKeeper: Record<KeeperLetter, number>;
  keepers: Map<string, Keeper>;
}) {
  const pct = stats.priorityTotal ? Math.round(((stats.priorityTotal - stats.priorityPending) / stats.priorityTotal) * 100) : 0;
  return (
    <div className="card px-4 py-3 flex flex-wrap items-center gap-x-6 gap-y-2">
      <Stat label="Validadas" value={stats.validated} tone="lime" />
      <Stat label="Descartadas" value={stats.descartadas} />
      <Stat label="Pendientes" value={stats.pending} sub={"de " + stats.total + " · " + stats.priorityPending + " prioritarias"} />
      <Stat label="Mediana por decisión" value={stats.medianDecisionS == null ? "—" : stats.medianDecisionS.toFixed(1) + " s"} />
      <Stat label="Sugerencias aceptadas" value={stats.acceptedPct == null ? "—" : stats.acceptedPct + "%"} sub={stats.withSuggestion ? "sobre " + stats.withSuggestion : undefined} />
      <div className="flex-1 min-w-[180px]">
        <div className="h-1.5 rounded-full bg-[#24242e] overflow-hidden">
          <div className="h-full bg-[#c8ff3e]" style={{ width: pct + "%" }} />
        </div>
        <div className="text-[10.5px] text-[#8A8A98] mt-1">
          Cola prioritaria {pct}% · Por arquero (validadas):{" "}
          {KEEPER_ORDER.map((L) => (keepers.get(L)?.name.split(" ").slice(-1)[0] ?? L) + " " + perKeeper[L]).join(" · ")}{" "}
          <span className="text-[#6e6e7c]">— sin depurar duplicados entre cámaras</span>
        </div>
      </div>
    </div>
  );
}

function Stat({ label, value, sub, tone }: { label: string; value: number | string; sub?: string; tone?: "lime" }) {
  return (
    <div>
      <div className={"text-[20px] font-extrabold tabular-nums leading-none " + (tone === "lime" ? "text-[#c8ff3e]" : "")}>{value}</div>
      <div className="text-[10.5px] text-[#8A8A98] mt-1">
        {label}
        {sub ? <span className="text-[#6e6e7c]"> · {sub}</span> : null}
      </div>
    </div>
  );
}

function TestResult({ test, validations, onRestart, onClose }: { test: TestRun; validations: Validation[]; onRestart: () => void; onClose: () => void }) {
  const mine = validations.filter((v) => v.test_run_id === test.runId && !v.undone);
  const times = mine.map((v) => (v.decision_ms ?? 0) / 1000);
  const med = median(times);
  const sumS = times.reduce((a, b) => a + b, 0);
  const wall = ((test.finishedAt ?? Date.now()) - test.startedAt) / 1000;
  const withSug = mine.filter((v) => v.suggestion_original);
  const acc = withSug.filter((v) => v.final_keeper === v.suggestion_original).length;
  const desc = mine.filter((v) => v.final_keeper === "descartada").length;
  useEffect(() => {
    try {
      localStorage.setItem(TEST_KEY, JSON.stringify({ runId: test.runId, at: new Date().toISOString(), decisiones: mine.length, total_s: Math.round(wall), mediana_s: med }));
    } catch {}
  }, [test.runId, mine.length, wall, med]);
  return (
    <div className="card p-5 max-w-[720px]">
      <h2 className="text-[16px] font-bold">Resultado de la prueba de 20 acciones</h2>
      <div className="flex flex-wrap gap-6 mt-4">
        <Stat label="Tiempo total (reloj)" value={fmtTime(Math.round(wall))} tone="lime" />
        <Stat label="Suma de decisiones" value={fmtTime(Math.round(sumS))} />
        <Stat label="Mediana por acción" value={med == null ? "—" : med.toFixed(1) + " s"} />
        <Stat label="Decididas" value={mine.length} sub={test.skipped ? test.skipped + " saltadas" : undefined} />
        <Stat label="Sugerencias aceptadas" value={withSug.length ? Math.round((acc / withSug.length) * 100) + "%" : "—"} />
        <Stat label="Descartadas" value={desc} />
      </div>
      <p className="text-[11.5px] text-[#8A8A98] mt-4">
        Con esta mediana, revisar las {194} prioritarias de esta sesión llevaría unos {med == null ? "—" : Math.round((med * 194) / 60) + " min"} uno
        por uno (menos con tandas). Todas las decisiones quedaron registradas.
      </p>
      <div className="flex gap-2 mt-4">
        <button className="chip" onClick={onRestart}>Repetir prueba</button>
        <button className="chip" onClick={onClose}>Cerrar</button>
      </div>
    </div>
  );
}

function BatchPanel({
  batches,
  batch,
  keepers,
  excluded,
  previewId,
  byId,
  saving,
  onPick,
  onToggle,
  onPreview,
  onConfirm,
}: {
  batches: Batch[];
  batch: Batch | null;
  keepers: Map<string, Keeper>;
  excluded: string[];
  previewId: string | null;
  byId: Map<string, ObservationWithUrls>;
  saving: boolean;
  onPick: (k: string | null) => void;
  onToggle: (id: string) => void;
  onPreview: (id: string | null) => void;
  onConfirm: () => void;
}) {
  if (!batch) {
    return (
      <div className="card p-4">
        <p className="text-[12px] text-[#a9a9b6]">
          Tandas: acciones seguidas de la misma cámara y ejercicio, con el mismo arquero sugerido, sin simultáneas y sin huecos de más de 15 s. Se
          previsualizan y se confirman juntas, destildando las excepciones.
        </p>
        {batches.length === 0 ? (
          <p className="text-[13px] mt-3">No hay tandas disponibles con las acciones pendientes.</p>
        ) : (
          <div className="grid gap-2 mt-3 sm:grid-cols-2 xl:grid-cols-3">
            {batches.map((b) => (
              <button key={b.key} className="card p-3 text-left hover:border-[#c8ff3e]" onClick={() => onPick(b.key)}>
                <div className="flex items-center gap-2">
                  <span className="tg">{cameraLabel(b.camara)}</span>
                  <span className="text-[12.5px] font-semibold">{b.items.length} acciones</span>
                </div>
                <div className="text-[12px] mt-1">{b.tipo_tarea}</div>
                <div className="text-[11px] text-[#8A8A98] mt-0.5">
                  Sugerido: {finalLabel(b.arquero, keepers)} · {fmtTime(b.items[0].observacion_s)}–{fmtTime(b.items[b.items.length - 1].observacion_s)}
                </div>
              </button>
            ))}
          </div>
        )}
      </div>
    );
  }
  const ex = new Set(excluded);
  const n = batch.items.filter((o) => !ex.has(o.id)).length;
  const preview = previewId ? byId.get(previewId) : null;
  return (
    <div className="card p-4 flex flex-col gap-3">
      <div className="flex items-center gap-2 flex-wrap">
        <button className="chip" onClick={() => onPick(null)}>← Tandas</button>
        <span className="tg">{cameraLabel(batch.camara)}</span>
        <span className="text-[13px] font-semibold">{batch.tipo_tarea}</span>
        <span className="text-[11.5px] text-[#8A8A98]">Sugerido para todas: {finalLabel(batch.arquero, keepers)} (sin validar)</span>
      </div>
      {preview?.clip_url && (
        <div className="bg-black rounded-lg overflow-hidden max-w-[640px] aspect-video">
          <video key={preview.clip_url} src={preview.clip_url} autoPlay muted loop playsInline className="w-full h-full object-contain" />
        </div>
      )}
      <div className="flex gap-2 overflow-x-auto pb-1">
        {batch.items.map((o) => {
          const off = ex.has(o.id);
          return (
            <div key={o.id} className="flex-none w-[150px]">
              <button
                onClick={() => onPreview(o.id)}
                className="block w-full aspect-video rounded-md overflow-hidden bg-black relative"
                style={{ outline: previewId === o.id ? "2px solid var(--lime)" : "none", opacity: off ? 0.35 : 1 }}
                title="Ver clip"
              >
                {byId.get(o.id)?.thumb_url && <img src={byId.get(o.id)!.thumb_url} alt={o.id} className="w-full h-full object-cover" />}
                <span className="absolute bottom-1 left-1 text-[10px] bg-black/70 px-1 rounded tabular-nums">{fmtTime(o.observacion_s)}</span>
              </button>
              <label className="flex items-start gap-1.5 mt-1 text-[10.5px] text-[#a9a9b6] leading-tight">
                <input type="checkbox" checked={!off} onChange={() => onToggle(o.id)} className="mt-0.5" />
                <span>
                  {o.id} · {o.accion}
                </span>
              </label>
            </div>
          );
        })}
      </div>
      <div className="flex items-center gap-3">
        <button className="cta" disabled={!n || saving} onClick={onConfirm}>
          Confirmar {n} como {finalLabel(batch.arquero, keepers)} (Enter)
        </button>
        <span className="text-[11px] text-[#8A8A98]">Las destildadas quedan en la cola para revisarlas una por una.</span>
      </div>
    </div>
  );
}

function AllTable({
  obs,
  decided,
  keepers,
  filterCam,
  setFilterCam,
  onOpen,
}: {
  obs: ObservationWithUrls[];
  decided: Map<string, Validation>;
  keepers: Map<string, Keeper>;
  filterCam: string;
  setFilterCam: (c: string) => void;
  onOpen: (id: string) => void;
}) {
  const cams = [...new Set(obs.map((o) => o.camara))].sort();
  const rows = [...obs].sort((a, b) => a.sort_order - b.sort_order).filter((o) => filterCam === "todas" || o.camara === filterCam);
  return (
    <div className="card p-4">
      <div className="flex gap-2 flex-wrap mb-3">
        {["todas", ...cams].map((c) => (
          <button key={c} className={"chip" + (filterCam === c ? " on" : "")} onClick={() => setFilterCam(c)}>
            {c === "todas" ? "Todas las cámaras" : cameraLabel(c)}
          </button>
        ))}
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-[11.5px]">
          <thead className="text-[#8A8A98] text-left">
            <tr>
              <th className="py-1.5 pr-3">Id</th>
              <th className="pr-3">Cámara</th>
              <th className="pr-3">Tiempo</th>
              <th className="pr-3">Ejercicio</th>
              <th className="pr-3">Acción</th>
              <th className="pr-3">Sugerencia</th>
              <th className="pr-3">Decisión vigente</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {rows.map((o) => {
              const d = decided.get(o.id);
              return (
                <tr key={o.id} className="border-t border-[#24242e]">
                  <td className="py-1.5 pr-3 tabular-nums">{o.id}</td>
                  <td className="pr-3">{o.camara}</td>
                  <td className="pr-3 tabular-nums">{fmtTime(o.observacion_s)}</td>
                  <td className="pr-3">{o.tipo_tarea}</td>
                  <td className="pr-3">{d?.accion_corregida ?? o.accion}{o.is_simultaneous ? " ⧉" : ""}</td>
                  <td className="pr-3 text-[#8A8A98]">
                    {o.arquero ? finalLabel(o.arquero, keepers) : "—"} <span className="text-[#6e6e7c]">({o.estado})</span>
                  </td>
                  <td className="pr-3">{d ? finalLabel(d.final_keeper, keepers) + " · " + d.validated_by : <span className="text-[#6e6e7c]">pendiente</span>}</td>
                  <td>
                    <button className="chip" onClick={() => onOpen(o.id)}>
                      {d ? "Corregir" : "Revisar"}
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="text-[10.5px] text-[#6e6e7c] mt-2">⧉ = instante simultáneo (dos arqueros a la vez).</p>
    </div>
  );
}
