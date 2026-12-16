"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ABP_NOTE,
  FASE_LABEL,
  FASES,
  fmtStart,
  LIMITATION,
  parseStart,
  TIPO_LABEL,
  TIPOS,
  WINDOWS,
  type SpFase,
  type SpIdea,
  type SpKind,
  type SpTipo,
  type SpVideo,
} from "@/lib/sp/catalog";

export const IDEAS_EVENT = "sp-ideas-changed";
const INPUT = "bg-[#0e0e12] border border-[#2a2a35] rounded-md px-2.5 py-1.5 text-[12.5px] text-[#ededf2] w-full";

export function Limitation({ compact = false }: { compact?: boolean }) {
  return (
    <div className={"rounded-lg border border-[#ffc46b55] bg-[#ffc46b10] text-[#ffc46b] " + (compact ? "px-3 py-2 text-[11px]" : "px-3.5 py-2.5 text-[11.5px]")} data-testid="sp-limitation">
      <b>Limitación:</b> {LIMITATION}
    </div>
  );
}

export function ClassificationNote() {
  return (
    <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[#8A8A98]">
      <span className="text-[#C4C4CF] font-semibold">Clasificación:</span>
      {TIPOS.map((t) => (
        <span key={t.id} className="tg lav">{t.plural}</span>
      ))}
      <span>· {ABP_NOTE} · Cada jugada se marca en ataque o defensa.</span>
    </div>
  );
}

export type Filters = { tipo: SpTipo | "todos"; fase: SpFase | "todas"; months: number };

export function FilterBar({ value, onChange, showWindow = true, windowNote }: { value: Filters; onChange: (f: Filters) => void; showWindow?: boolean; windowNote?: string }) {
  return (
    <div className="flex flex-wrap items-center gap-1.5" data-testid="sp-filterbar">
      <span className="text-[10.5px] uppercase tracking-wider text-[#6E6E7C] mr-1">Tipo</span>
      {(["todos", ...TIPOS.map((t) => t.id)] as (SpTipo | "todos")[]).map((t) => (
        <button key={t} className={"chip" + (value.tipo === t ? " on" : "")} onClick={() => onChange({ ...value, tipo: t })} data-testid={"sp-tipo-" + t}>
          {t === "todos" ? "Todos" : TIPOS.find((x) => x.id === t)?.plural}
        </button>
      ))}
      <span className="text-[10.5px] uppercase tracking-wider text-[#6E6E7C] ml-2 mr-1">Fase</span>
      {(["todas", "ataque", "defensa"] as const).map((f) => (
        <button key={f} className={"chip tag" + (value.fase === f ? " on" : "")} onClick={() => onChange({ ...value, fase: f })}>
          {f === "todas" ? "Ataque y defensa" : FASE_LABEL[f]}
        </button>
      ))}
      {showWindow && (
        <>
          <span className="text-[10.5px] uppercase tracking-wider text-[#6E6E7C] ml-2 mr-1">Ventana</span>
          <select className="pf-select !w-auto" value={value.months} onChange={(e) => onChange({ ...value, months: Number(e.target.value) })} data-testid="sp-window">
            {WINDOWS.map((w) => (
              <option key={w.months} value={w.months}>Últimos {w.label}</option>
            ))}
          </select>
          {windowNote && <span className="text-[10.5px] text-[#8A8A98]">{windowNote}</span>}
        </>
      )}
    </div>
  );
}

export function YouTubeEmbed({ id, start, title }: { id: string; start: number; title: string }) {
  return (
    <div className="relative w-full overflow-hidden rounded-lg bg-black" style={{ aspectRatio: "16 / 9" }}>
      <iframe
        key={id + ":" + start}
        className="absolute inset-0 h-full w-full"
        src={"https://www.youtube-nocookie.com/embed/" + id + "?rel=0&start=" + start}
        title={title}
        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
        referrerPolicy="strict-origin-when-cross-origin"
        allowFullScreen
      />
    </div>
  );
}

function fmtDate(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  return isNaN(d.getTime()) ? "" : d.toLocaleDateString("es-AR", { day: "2-digit", month: "short", year: "numeric" });
}

export type SaveContext = { equipo?: string; liga?: string; jugador?: string; entity_id?: number; defaultTipo?: SpTipo; defaultFase?: SpFase };

function SaveIdeaForm({ video, ctx, onDone }: { video: SpVideo; ctx: SaveContext; onDone: (saved: boolean) => void }) {
  const [tipo, setTipo] = useState<SpTipo>(ctx.defaultTipo ?? "abp");
  const [subtipo, setSubtipo] = useState("");
  const [fase, setFase] = useState<SpFase>(ctx.defaultFase ?? "ataque");
  const [equipo, setEquipo] = useState(ctx.equipo ?? "");
  const [liga, setLiga] = useState(ctx.liga ?? "");
  const [jugador, setJugador] = useState(ctx.jugador ?? "");
  const [notas, setNotas] = useState("");
  const [start, setStart] = useState("0:00");
  const [by, setBy] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const subs = TIPOS.find((t) => t.id === tipo)?.subtipos ?? [];

  async function save() {
    setBusy(true);
    setErr("");
    try {
      const res = await fetch("/api/pelota-parada/ideas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          youtube_id: video.id,
          title: video.title,
          channel: video.channel,
          published_at: video.publishedAt,
          tipo,
          subtipo,
          fase,
          equipo,
          liga,
          jugador,
          notas,
          start_s: parseStart(start),
          entity_id: ctx.entity_id,
          created_by: by,
        }),
      });
      const j = await res.json();
      if (!res.ok) throw new Error(j.error ?? "No se pudo guardar.");
      window.dispatchEvent(new Event(IDEAS_EVENT));
      onDone(true);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "No se pudo guardar.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-2 rounded-lg border border-[#2a2a35] bg-[#121218] p-3 flex flex-col gap-2" data-testid="sp-save-form">
      <div className="text-[11.5px] font-semibold text-[#C4C4CF]">Clasificar y guardar en el repo de ideas</div>
      <div className="grid grid-cols-2 gap-2">
        <label className="text-[10.5px] text-[#8A8A98] flex flex-col gap-1">Tipo
          <select className="pf-select" value={tipo} onChange={(e) => { setTipo(e.target.value as SpTipo); setSubtipo(""); }} data-testid="sp-save-tipo">
            {TIPOS.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
          </select>
        </label>
        <label className="text-[10.5px] text-[#8A8A98] flex flex-col gap-1">{tipo === "abp" ? "Subtipo (obligatorio)" : "Subtipo"}
          <select className="pf-select" value={subtipo} onChange={(e) => setSubtipo(e.target.value)} data-testid="sp-save-subtipo">
            <option value="">{tipo === "abp" ? "Elegí…" : "—"}</option>
            {subs.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        </label>
        <label className="text-[10.5px] text-[#8A8A98] flex flex-col gap-1">Fase
          <select className="pf-select" value={fase} onChange={(e) => setFase(e.target.value as SpFase)} data-testid="sp-save-fase">
            {FASES.map((f) => <option key={f.id} value={f.id}>{f.label}</option>)}
          </select>
        </label>
        <label className="text-[10.5px] text-[#8A8A98] flex flex-col gap-1">Minuto de inicio (m:ss)
          <input className={INPUT} value={start} onChange={(e) => setStart(e.target.value)} placeholder="1:25" data-testid="sp-save-start" />
        </label>
        <label className="text-[10.5px] text-[#8A8A98] flex flex-col gap-1">Equipo
          <input className={INPUT} value={equipo} onChange={(e) => setEquipo(e.target.value)} maxLength={80} />
        </label>
        <label className="text-[10.5px] text-[#8A8A98] flex flex-col gap-1">Liga / competición
          <input className={INPUT} value={liga} onChange={(e) => setLiga(e.target.value)} maxLength={60} />
        </label>
        <label className="text-[10.5px] text-[#8A8A98] flex flex-col gap-1">Jugador
          <input className={INPUT} value={jugador} onChange={(e) => setJugador(e.target.value)} maxLength={80} />
        </label>
        <label className="text-[10.5px] text-[#8A8A98] flex flex-col gap-1">Quién guarda
          <input className={INPUT} value={by} onChange={(e) => setBy(e.target.value)} maxLength={60} placeholder="Ej.: Martín" />
        </label>
      </div>
      <label className="text-[10.5px] text-[#8A8A98] flex flex-col gap-1">Notas
        <textarea className={INPUT + " min-h-[52px]"} value={notas} onChange={(e) => setNotas(e.target.value)} maxLength={1000} placeholder="Qué mirar: bloqueo al arquero, arrastre al primer palo…" data-testid="sp-save-notas" />
      </label>
      {err && <div className="text-[11.5px] text-[#ff8a8a]">{err}</div>}
      <div className="flex gap-2">
        <button className="cta" disabled={busy} onClick={save} data-testid="sp-save-submit">{busy ? "Guardando…" : "Guardar idea"}</button>
        <button className="chip" onClick={() => onDone(false)}>Cancelar</button>
      </div>
    </div>
  );
}

type SearchResp = { items: SpVideo[]; next?: string; source: string; fetchedAt?: string; message?: string; live?: boolean; error?: string };

/** Resultados de YouTube para un equipo o jugador: ver con embed oficial y guardar clasificado. */
export function VideoSearch({ subject, kind, filters, ctx, heading }: { subject: string; kind: SpKind | "equipo"; filters: Filters; ctx: SaveContext; heading?: string }) {
  const [data, setData] = useState<SearchResp | null>(null);
  const [loading, setLoading] = useState(false);
  const [order, setOrder] = useState<"relevance" | "date">("relevance");
  const [playing, setPlaying] = useState<SpVideo | null>(null);
  const [saving, setSaving] = useState<string | null>(null);
  const [savedIds, setSavedIds] = useState<string[]>([]);

  const load = useCallback(
    async (page?: string) => {
      setLoading(true);
      const p = new URLSearchParams({ subject, kind, tipo: filters.tipo, fase: filters.fase, months: String(filters.months), order });
      if (page) p.set("page", page);
      try {
        const res = await fetch("/api/pelota-parada/videos?" + p.toString());
        const j = (await res.json()) as SearchResp;
        if (!res.ok) throw new Error(j.error ?? "Error");
        setData((prev) => (page && prev ? { ...j, items: [...prev.items, ...j.items] } : j));
      } catch (e) {
        setData({ items: [], source: "none", message: e instanceof Error ? e.message : "No se pudo buscar." });
      } finally {
        setLoading(false);
      }
    },
    [subject, kind, filters.tipo, filters.fase, filters.months, order],
  );

  useEffect(() => {
    setPlaying(null);
    setSaving(null);
    load();
  }, [load]);

  return (
    <div className="card p-4 flex flex-col gap-3" data-testid="sp-video-search">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h4 className="text-[13px] font-bold">{heading ?? "Videos públicos · " + subject}</h4>
        <div className="flex items-center gap-1.5">
          <button className={"chip" + (order === "relevance" ? " on" : "")} onClick={() => setOrder("relevance")}>Relevancia</button>
          <button className={"chip" + (order === "date" ? " on" : "")} onClick={() => setOrder("date")}>Más recientes</button>
        </div>
      </div>
      <div className="text-[10.5px] text-[#6E6E7C]">
        Fuente: YouTube (búsqueda pública, embed oficial) · {filters.tipo === "todos" ? "todos los tipos" : TIPO_LABEL[filters.tipo]} · últimos {WINDOWS.find((w) => w.months === filters.months)?.label ?? filters.months + " meses"}
        {data?.source === "cache" || data?.source === "cache-stale" ? " · búsqueda guardada del " + fmtDate(data.fetchedAt ?? null) : ""}
      </div>
      {playing && (
        <div className="flex flex-col gap-1.5" data-testid="sp-player">
          <YouTubeEmbed id={playing.id} start={0} title={playing.title} />
          <div className="text-[11.5px] text-[#C4C4CF]">{playing.title} <span className="text-[#6E6E7C]">· {playing.channel}</span></div>
        </div>
      )}
      {loading && !data?.items.length && <p className="text-[12px] text-[#8A8A98]">Buscando videos…</p>}
      {data?.message && <p className="text-[12px] text-[#ffc46b]">{data.message}</p>}
      {data && !loading && !data.items.length && !data.message && <p className="text-[12px] text-[#8A8A98]">Sin videos para esta búsqueda. Probá ampliar la ventana o cambiar el tipo.</p>}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3" data-testid="sp-results">
        {data?.items.map((v) => (
          <div key={v.id} className="rounded-lg border border-[#24242e] bg-[#121218] overflow-hidden flex flex-col" data-testid="sp-result">
            <button className="relative block text-left" onClick={() => setPlaying(v)} title="Ver acá">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={v.thumb} alt="" className="w-full aspect-video object-cover" loading="lazy" />
              <span className="absolute bottom-1.5 left-1.5 tg">▶ Ver</span>
            </button>
            <div className="p-2.5 flex flex-col gap-1.5 flex-1">
              <div className="text-[12px] font-semibold leading-snug line-clamp-2">{v.title}</div>
              <div className="text-[10.5px] text-[#8A8A98]">{v.channel} · {fmtDate(v.publishedAt)}</div>
              <div className="mt-auto flex gap-1.5 flex-wrap">
                {savedIds.includes(v.id) ? (
                  <span className="st lime">Guardada en ideas</span>
                ) : (
                  <button className="chip" onClick={() => setSaving(saving === v.id ? null : v.id)} data-testid="sp-save-open">+ Guardar idea</button>
                )}
                <a className="chip" href={"https://www.youtube.com/watch?v=" + v.id} target="_blank" rel="noopener noreferrer">YouTube ↗</a>
              </div>
              {saving === v.id && (
                <SaveIdeaForm
                  video={v}
                  ctx={{ ...ctx, defaultTipo: ctx.defaultTipo ?? (filters.tipo !== "todos" ? filters.tipo : undefined), defaultFase: ctx.defaultFase ?? (filters.fase !== "todas" ? filters.fase : undefined) }}
                  onDone={(ok) => { setSaving(null); if (ok) setSavedIds((s) => [...s, v.id]); }}
                />
              )}
            </div>
          </div>
        ))}
      </div>
      {data?.next && <button className="chip self-start" disabled={loading} onClick={() => load(data.next)}>{loading ? "Cargando…" : "Ver más resultados"}</button>}
    </div>
  );
}

export function useIdeas() {
  const [ideas, setIdeas] = useState<SpIdea[] | null>(null);
  const [error, setError] = useState("");
  const reload = useCallback(async () => {
    try {
      const res = await fetch("/api/pelota-parada/ideas");
      const j = await res.json();
      if (!res.ok) throw new Error(j.error ?? "Error");
      setIdeas(j.ideas as SpIdea[]);
      setError("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudieron cargar las ideas.");
      setIdeas([]);
    }
  }, []);
  useEffect(() => {
    reload();
    const h = () => reload();
    window.addEventListener(IDEAS_EVENT, h);
    return () => window.removeEventListener(IDEAS_EVENT, h);
  }, [reload]);
  return { ideas, error, reload };
}

/** Repo de ideas guardadas con filtros transversales (tipo, fase, equipo, jugador, liga). */
export function IdeasRepo({ title = "Repo de ideas guardadas", scope, filters }: { title?: string; scope?: { entityId?: number; name?: string }; filters?: Filters }) {
  const { ideas, error, reload } = useIdeas();
  const [tipo, setTipo] = useState<SpTipo | "todos">("todos");
  const [fase, setFase] = useState<SpFase | "todas">("todas");
  const [equipo, setEquipo] = useState("");
  const [jugador, setJugador] = useState("");
  const [liga, setLiga] = useState("");
  const [open, setOpen] = useState<number | null>(null);
  const effTipo = filters ? filters.tipo : tipo;
  const effFase = filters ? filters.fase : fase;

  const scoped = useMemo(() => {
    const all = ideas ?? [];
    if (!scope) return all;
    const n = (scope.name ?? "").toLowerCase();
    return all.filter((i) => (scope.entityId && i.entity_id === scope.entityId) || (n && ((i.jugador ?? "").toLowerCase() === n || (i.equipo ?? "").toLowerCase() === n)));
  }, [ideas, scope]);
  const uniq = (k: "equipo" | "jugador" | "liga") => [...new Set(scoped.map((i) => i[k]).filter((x): x is string => !!x))].sort();
  const shown = scoped.filter(
    (i) => (effTipo === "todos" || i.tipo === effTipo) && (effFase === "todas" || i.fase === effFase) && (!equipo || i.equipo === equipo) && (!jugador || i.jugador === jugador) && (!liga || i.liga === liga),
  );

  async function remove(id: number) {
    if (!window.confirm("¿Borrar esta idea del repo? El video sigue en YouTube; solo se borra la idea guardada.")) return;
    await fetch("/api/pelota-parada/ideas?id=" + id, { method: "DELETE" });
    reload();
  }

  return (
    <div className="card p-4 flex flex-col gap-3" data-testid="sp-repo">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h4 className="text-[13px] font-bold">{title} <span className="text-[#8A8A98] font-normal">· {shown.length} de {scoped.length}</span></h4>
      </div>
      <div className="flex flex-wrap gap-2 items-center">
        {!filters && (
          <>
            <select className="pf-select !w-auto" value={tipo} onChange={(e) => setTipo(e.target.value as SpTipo | "todos")} data-testid="sp-repo-tipo">
              <option value="todos">Tipo: todos</option>
              {TIPOS.map((t) => <option key={t.id} value={t.id}>{t.plural}</option>)}
            </select>
            <select className="pf-select !w-auto" value={fase} onChange={(e) => setFase(e.target.value as SpFase | "todas")}>
              <option value="todas">Fase: ataque y defensa</option>
              {FASES.map((f) => <option key={f.id} value={f.id}>{f.label}</option>)}
            </select>
          </>
        )}
        <select className="pf-select !w-auto" value={equipo} onChange={(e) => setEquipo(e.target.value)} data-testid="sp-repo-equipo">
          <option value="">Equipo: todos</option>
          {uniq("equipo").map((x) => <option key={x}>{x}</option>)}
        </select>
        <select className="pf-select !w-auto" value={jugador} onChange={(e) => setJugador(e.target.value)}>
          <option value="">Jugador: todos</option>
          {uniq("jugador").map((x) => <option key={x}>{x}</option>)}
        </select>
        <select className="pf-select !w-auto" value={liga} onChange={(e) => setLiga(e.target.value)}>
          <option value="">Liga: todas</option>
          {uniq("liga").map((x) => <option key={x}>{x}</option>)}
        </select>
      </div>
      {error && <p className="text-[12px] text-[#ff8a8a]">{error}</p>}
      {ideas === null && <p className="text-[12px] text-[#8A8A98]">Cargando…</p>}
      {ideas !== null && !shown.length && (
        <p className="text-[12px] text-[#8A8A98]">Todavía no hay ideas guardadas{scoped.length ? " con estos filtros" : ""}. Guardá un video desde los resultados con “+ Guardar idea”.</p>
      )}
      <ul className="flex flex-col gap-2">
        {shown.map((i) => (
          <li key={i.id} className="rounded-lg border border-[#24242e] bg-[#121218] p-2.5 flex flex-col gap-2" data-testid="sp-idea">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="tg">{TIPO_LABEL[i.tipo]}{i.subtipo ? " · " + i.subtipo : ""}</span>
              <span className="tg lav">{FASE_LABEL[i.fase]}</span>
              {i.equipo && <span className="tg amb">{i.equipo}</span>}
              {i.jugador && <span className="tg amb">{i.jugador}</span>}
              {i.liga && <span className="text-[10.5px] text-[#8A8A98]">{i.liga}</span>}
              <span className="text-[10.5px] text-[#6E6E7C] ml-auto">desde {fmtStart(i.start_s)} · {i.created_by} · {fmtDate(i.created_at)}</span>
            </div>
            <div className="text-[12.5px] font-semibold">{i.title}</div>
            {i.notas && <div className="text-[11.5px] text-[#C4C4CF] whitespace-pre-wrap">{i.notas}</div>}
            {open === i.id && <YouTubeEmbed id={i.youtube_id} start={i.start_s} title={i.title} />}
            <div className="flex gap-1.5 flex-wrap">
              <button className="chip" onClick={() => setOpen(open === i.id ? null : i.id)} data-testid="sp-idea-play">{open === i.id ? "Cerrar video" : "▶ Ver desde " + fmtStart(i.start_s)}</button>
              <a className="chip" href={"https://www.youtube.com/watch?v=" + i.youtube_id + "&t=" + i.start_s + "s"} target="_blank" rel="noopener noreferrer">YouTube ↗</a>
              <button className="chip" onClick={() => remove(i.id)} data-testid="sp-idea-delete">Borrar</button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function MetricsEmpty({ name }: { name: string }) {
  return (
    <div className="rounded-lg border border-dashed border-[#2a2a35] px-3.5 py-3 text-[12px] text-[#8A8A98]" data-testid="sp-metrics-empty">
      <b className="text-[#C4C4CF]">Métricas: requiere conectar feed de eventos.</b> Para {name} no se muestran números: no hay datos verificados cargados.
      Con un feed (Wyscout, Opta, StatsBomb, etc.) acá aparecerían córners, tiros libres, laterales y penales a favor y en contra, con link al segundo exacto.{" "}
      <a href="/rivales" className="text-[#c9c3ff] underline">Ver cómo se vería, con datos de muestra</a>.
    </div>
  );
}
