"use client";

import { useEffect, useMemo, useState } from "react";
import {
  ARSENAL_CORNER_IDEAS,
  ARSENAL_IDEA_BY_ID,
  type ArsenalCornerId,
} from "@/lib/pelota-parada/arsenal-ideas";

/**
 * Armador de sesión de entrenamiento (Pelota parada · Ideas).
 * Trabaja SOLO con un borrador local del navegador (estado + localStorage).
 * Lee las rutinas guardadas (savedKeys) pero NUNCA escribe en sp_training_saved_ideas.
 */

export type SessionFocus = "Ofensivo" | "Defensivo" | "Arquero" | "Mixto";
export const SESSION_FOCUSES: SessionFocus[] = ["Ofensivo", "Defensivo", "Arquero", "Mixto"];
export const SESSION_DURATIONS = [5, 10, 15, 20, 25, 30] as const;

type FreeKind = "libre-pp" | "libre-arq";

export interface SessionBlock {
  uid: string;
  kind: "arsenal" | FreeKind;
  ideaId?: ArsenalCornerId;
  title: string;
  minutes: number;
  focus: SessionFocus;
  note: string;
}

export interface SessionDraft {
  title: string;
  date: string;
  blocks: SessionBlock[];
  fromTemplate: boolean;
}

const STORAGE_KEY = "pf-sp-training-session-draft-v1";
const DEFAULT_TITLE = "Sesión pelota parada · Borrador CT";
const NOTE_MAX = 240;

const FREE_LABEL: Record<FreeKind, string> = {
  "libre-pp": "Bloque libre · Pelota parada",
  "libre-arq": "Bloque libre · Arqueros",
};

let uidSeq = 0;
function newUid(): string {
  uidSeq += 1;
  return `b${Date.now().toString(36)}${uidSeq.toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}

function emptyDraft(): SessionDraft {
  return { title: DEFAULT_TITLE, date: "", blocks: [], fromTemplate: false };
}

function arsenalBlock(id: ArsenalCornerId, minutes = 10, focus: SessionFocus = "Ofensivo", note = ""): SessionBlock {
  const idea = ARSENAL_IDEA_BY_ID[id];
  return { uid: newUid(), kind: "arsenal", ideaId: id, title: idea.title, minutes, focus, note };
}

function freeBlock(kind: FreeKind): SessionBlock {
  return {
    uid: newUid(),
    kind,
    title: FREE_LABEL[kind],
    minutes: 10,
    focus: kind === "libre-arq" ? "Arquero" : "Mixto",
    note: "",
  };
}

/** Plantilla de ensayo: 3 bloques · 35 min. Borrador de ejemplo, sujeto a criterio del CT. */
function templateDraft(): SessionDraft {
  return {
    title: DEFAULT_TITLE,
    date: "",
    fromTemplate: true,
    blocks: [
      arsenalBlock("arsenal-mun-01", 15, "Ofensivo", "Trabajar salida del arquero al 1.er palo"),
      arsenalBlock("arsenal-cry-01", 10, "Mixto", "Arrastres y llegada liberada al segundo palo"),
      {
        ...freeBlock("libre-arq"),
        minutes: 10,
        note: "Juego con los pies y distribución bajo presión",
      },
    ],
  };
}

function sanitizeDraft(raw: unknown): SessionDraft | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Partial<SessionDraft>;
  if (!Array.isArray(r.blocks)) return null;
  const blocks: SessionBlock[] = [];
  for (const b of r.blocks as Partial<SessionBlock>[]) {
    if (!b || typeof b !== "object") continue;
    const minutes = SESSION_DURATIONS.includes(b.minutes as (typeof SESSION_DURATIONS)[number]) ? (b.minutes as number) : 10;
    const focus = SESSION_FOCUSES.includes(b.focus as SessionFocus) ? (b.focus as SessionFocus) : "Mixto";
    const note = typeof b.note === "string" ? b.note.slice(0, NOTE_MAX) : "";
    if (b.kind === "arsenal" && b.ideaId && b.ideaId in ARSENAL_IDEA_BY_ID) {
      blocks.push({ uid: newUid(), kind: "arsenal", ideaId: b.ideaId, title: ARSENAL_IDEA_BY_ID[b.ideaId].title, minutes, focus, note });
    } else if (b.kind === "libre-pp" || b.kind === "libre-arq") {
      const title = typeof b.title === "string" && b.title.trim() ? b.title.slice(0, 80) : FREE_LABEL[b.kind];
      blocks.push({ uid: newUid(), kind: b.kind, title, minutes, focus, note });
    }
  }
  return {
    title: typeof r.title === "string" && r.title.trim() ? r.title.slice(0, 120) : DEFAULT_TITLE,
    date: typeof r.date === "string" ? r.date.slice(0, 10) : "",
    blocks,
    fromTemplate: r.fromTemplate === true,
  };
}

function blockLabel(b: SessionBlock): string {
  if (b.kind === "arsenal" && b.ideaId) {
    const idea = ARSENAL_IDEA_BY_ID[b.ideaId];
    return `${idea.title} (${idea.matchShort})`;
  }
  return b.title;
}

function formatDate(iso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : "";
}

export function buildSessionPlanText(d: SessionDraft): string {
  const total = d.blocks.reduce((s, b) => s + b.minutes, 0);
  const byFocus = SESSION_FOCUSES.map((f) => {
    const list = d.blocks.filter((b) => b.focus === f);
    return `${f} ${list.reduce((s, b) => s + b.minutes, 0)} min (${list.length})`;
  }).join(" · ");
  const lines: string[] = [];
  lines.push(d.title || DEFAULT_TITLE);
  if (d.date) lines.push(`Fecha: ${formatDate(d.date)}`);
  lines.push("Borrador local del CT · hipótesis de ensayo sujeta a criterio del CT.");
  if (d.fromTemplate) lines.push("Incluye la plantilla de ensayo (borrador de ejemplo).");
  lines.push("");
  if (d.blocks.length === 0) {
    lines.push("(Sin bloques)");
  }
  d.blocks.forEach((b, i) => {
    lines.push(`${i + 1}. ${blockLabel(b)} — ${b.minutes} min · ${b.focus}`);
    if (b.note.trim()) lines.push(`   Consigna CT: ${b.note.trim()}`);
    if (b.kind === "arsenal" && b.ideaId) {
      const idea = ARSENAL_IDEA_BY_ID[b.ideaId];
      lines.push(`   Video oficial (${idea.videoTimeLabel}): ${idea.videoUrl}`);
      lines.push(`   Ejemplo ilustrativo hipotético: ${idea.argentinaAdaptation.illustrativeExample}`);
    }
  });
  lines.push("");
  lines.push(`Resumen: ${d.blocks.length} bloque${d.blocks.length === 1 ? "" : "s"} · ${total} min`);
  lines.push(`Por foco: ${byFocus}`);
  lines.push("");
  lines.push("Ejemplos ilustrativos hipotéticos para ensayar (sujetos a criterio del CT; no afirman convocatoria ni disponibilidad).");
  return lines.join("\n");
}

export function SpTrainingSessionBuilder({ savedKeys }: { savedKeys: ArsenalCornerId[] }) {
  const [draft, setDraft] = useState<SessionDraft>(emptyDraft);
  const [hydrated, setHydrated] = useState(false);
  const [restored, setRestored] = useState(false);
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState("");
  const [flash, setFlash] = useState("");

  // Restaurar borrador local
  useEffect(() => {
    // Diferido para no disparar renders en cascada dentro del efecto
    const t = window.setTimeout(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = sanitizeDraft(JSON.parse(raw));
        if (parsed) {
          setDraft(parsed);
          setRestored(parsed.blocks.length > 0 || parsed.title !== DEFAULT_TITLE || !!parsed.date);
        }
      }
    } catch {
      /* sin almacenamiento: se trabaja solo en memoria */
    }
    setHydrated(true);
    }, 0);
    return () => window.clearTimeout(t);
  }, []);

  // Persistir borrador local
  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(draft));
    } catch {
      /* ignorar */
    }
  }, [draft, hydrated]);

  const savedOrdered = useMemo(
    () => ARSENAL_CORNER_IDEAS.filter((i) => savedKeys.includes(i.id)).map((i) => i.id),
    [savedKeys],
  );
  const inSession = useMemo(
    () => new Set(draft.blocks.filter((b) => b.kind === "arsenal").map((b) => b.ideaId)),
    [draft.blocks],
  );

  const totalMinutes = draft.blocks.reduce((s, b) => s + b.minutes, 0);
  const focusDist = SESSION_FOCUSES.map((f) => {
    const list = draft.blocks.filter((b) => b.focus === f);
    return { focus: f, count: list.length, minutes: list.reduce((s, b) => s + b.minutes, 0) };
  });

  function notify(msg: string) {
    setFlash(msg);
    window.setTimeout(() => setFlash(""), 2600);
  }

  function loadSaved() {
    if (savedOrdered.length === 0) return;
    setDraft((d) => ({ ...d, fromTemplate: false, blocks: savedOrdered.map((id) => arsenalBlock(id)) }));
    setRestored(false);
    notify(`Se cargaron ${savedOrdered.length} rutina${savedOrdered.length === 1 ? "" : "s"} guardada${savedOrdered.length === 1 ? "" : "s"} en la sesión (los favoritos no se modifican).`);
  }

  function loadTemplate() {
    setDraft(templateDraft());
    setRestored(false);
    notify("Plantilla de ensayo cargada: borrador de ejemplo sujeto a criterio del CT.");
  }

  function addArsenal(id: ArsenalCornerId) {
    if (inSession.has(id)) return;
    setDraft((d) => ({ ...d, blocks: [...d.blocks, arsenalBlock(id)] }));
  }

  function addFree(kind: FreeKind) {
    setDraft((d) => ({ ...d, blocks: [...d.blocks, freeBlock(kind)] }));
  }

  function removeBlock(uid: string) {
    setDraft((d) => ({ ...d, blocks: d.blocks.filter((b) => b.uid !== uid) }));
  }

  function moveBlock(uid: string, dir: -1 | 1) {
    setDraft((d) => {
      const idx = d.blocks.findIndex((b) => b.uid === uid);
      const j = idx + dir;
      if (idx < 0 || j < 0 || j >= d.blocks.length) return d;
      const next = [...d.blocks];
      [next[idx], next[j]] = [next[j], next[idx]];
      return { ...d, blocks: next };
    });
  }

  function patchBlock(uid: string, patch: Partial<SessionBlock>) {
    setDraft((d) => ({ ...d, blocks: d.blocks.map((b) => (b.uid === uid ? { ...b, ...patch } : b)) }));
  }

  function clearSession() {
    setDraft(emptyDraft());
    setRestored(false);
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      /* ignorar */
    }
    notify("Borrador local limpiado. Las rutinas guardadas para entrenamiento siguen intactas.");
  }

  async function copyPlan() {
    const text = buildSessionPlanText(draft);
    setCopyError("");
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
      } else {
        throw new Error("clipboard unavailable");
      }
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2400);
    } catch {
      try {
        const ta = document.createElement("textarea");
        ta.value = text;
        ta.setAttribute("readonly", "");
        ta.style.position = "fixed";
        ta.style.opacity = "0";
        document.body.appendChild(ta);
        ta.select();
        const ok = document.execCommand("copy");
        document.body.removeChild(ta);
        if (!ok) throw new Error("copy failed");
        setCopied(true);
        window.setTimeout(() => setCopied(false), 2400);
      } catch {
        setCopyError("No se pudo copiar automáticamente. Seleccioná el texto de la vista previa y copialo.");
      }
    }
  }

  const planText = buildSessionPlanText(draft);
  const inputCls =
    "w-full min-w-0 rounded-lg border border-[#343444] bg-[#12121A] px-2.5 py-2 text-[12.5px] text-white outline-none focus:border-[#C8FF3D]";
  const btnGhost =
    "px-3 py-2 rounded-lg text-[12px] font-semibold border border-[#38384C] bg-[#222230] text-white hover:border-[#C8FF3D] transition-colors disabled:opacity-40 disabled:cursor-not-allowed";

  return (
    <section
      id="sesion-entrenamiento"
      data-testid="sp-training-session-builder"
      className="card p-4 sm:p-5 flex flex-col gap-4 scroll-mt-4 border border-[#3A3454] ts-session"
    >
      <style>{`
        .ts-print-only { display: none; }
        @media print {
          body { background: #fff !important; }
          body * { visibility: hidden !important; }
          #sesion-entrenamiento .ts-print-only, #sesion-entrenamiento .ts-print-only * { visibility: visible !important; }
          #sesion-entrenamiento { position: absolute !important; left: 0 !important; top: 0 !important; width: 100% !important; border: 0 !important; background: #fff !important; box-shadow: none !important; padding: 0 !important; }
          #sesion-entrenamiento .ts-print-only { display: block !important; color: #111 !important; font-size: 12pt; }
          #sesion-entrenamiento .ts-print-only table { width: 100%; border-collapse: collapse; margin-top: 10px; }
          #sesion-entrenamiento .ts-print-only th, #sesion-entrenamiento .ts-print-only td { border: 1px solid #999; padding: 6px; text-align: left; vertical-align: top; color: #111 !important; }
          #sesion-entrenamiento .ts-print-only a { color: #111 !important; word-break: break-all; }
        }
      `}</style>

      {/* Encabezado */}
      <div className="flex flex-wrap items-start justify-between gap-3 ts-screen">
        <div className="flex flex-col gap-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="st lav">Armado de sesión · Borrador local</span>
            <span className="text-[11px] px-2 py-0.5 rounded-full border border-[#343444] bg-[#181822] text-[#B8B8C8]">
              No modifica las rutinas guardadas
            </span>
          </div>
          <h2 className="text-[17px] sm:text-[18px] font-bold tracking-tight mt-0.5">Armador de sesión de entrenamiento</h2>
          <p className="text-[12px] text-[#9A9AA8] max-w-3xl">
            Armá la sesión de campo con las rutinas de Arsenal o bloques libres de pelota parada y arqueros: orden, duración, foco y consigna del CT. Todo queda como borrador local en este navegador.
          </p>
        </div>
        <div
          data-testid="session-saved-count"
          className="px-3 py-2 rounded-lg border border-[#2E4637] bg-[#101C15] text-[12px] flex items-center gap-2 shrink-0"
        >
          <span className="inline-block w-2 h-2 rounded-full bg-[#C8FF3D]" />
          <span className="text-[#C8D8CE]">
            Rutinas guardadas: <strong className="text-[#C8FF3D]">{savedKeys.length} de 4</strong>
          </span>
        </div>
      </div>

      {/* Carga */}
      <div className="flex flex-col gap-2 ts-screen">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={loadSaved}
            disabled={savedOrdered.length === 0}
            data-testid="session-load-saved"
            className="cta disabled:opacity-40 disabled:cursor-not-allowed"
            title={savedOrdered.length === 0 ? "Todavía no hay rutinas guardadas" : "Reemplaza los bloques de la sesión por las rutinas guardadas"}
          >
            Cargar guardadas en la sesión
          </button>
          <button type="button" onClick={loadTemplate} data-testid="session-load-template" className={btnGhost}>
            Cargar plantilla de ensayo (3 bloques · 35 min)
          </button>
        </div>
        <p className="text-[11px] text-[#9A9AA8]">
          <span className="text-[#D6CFFF] font-semibold">Plantilla de ensayo = borrador de ejemplo</span>, hipótesis sujeta a criterio del CT. Cargar guardadas o la plantilla reemplaza los bloques actuales de la sesión, sin tocar los favoritos guardados.
          {savedOrdered.length === 0 && " Todavía no hay rutinas guardadas: usá la plantilla de ensayo o agregá bloques abajo."}
        </p>
        {draft.fromTemplate && (
          <p data-testid="session-template-badge" className="text-[11.5px] rounded-lg border border-[#9e8cff55] bg-[#9e8cff10] px-3 py-2 text-[#D6D0FF]">
            Sesión armada desde la <strong>plantilla de ensayo (borrador de ejemplo)</strong> · hipótesis sujeta a criterio del CT.
          </p>
        )}
        {restored && (
          <p data-testid="session-restored" className="text-[11px] text-[#9AB3A4]">
            Se restauró el borrador local guardado en este navegador.
          </p>
        )}
      </div>

      {/* Agregar bloques */}
      <div className="flex flex-col gap-2 ts-screen">
        <span className="text-[11.5px] font-semibold text-[#C4C4CF]">Agregar a la sesión</span>
        <div className="flex flex-wrap gap-1.5">
          {ARSENAL_CORNER_IDEAS.map((idea) => {
            const added = inSession.has(idea.id);
            return (
              <button
                key={idea.id}
                type="button"
                onClick={() => addArsenal(idea.id)}
                disabled={added}
                data-testid={`session-add-${idea.id}`}
                className={"chip" + (added ? " on" : "")}
                title={idea.title}
              >
                {added ? "✓ " : "+ "}
                {idea.code} · {idea.targetZone}
                {savedKeys.includes(idea.id) ? " ★" : ""}
              </button>
            );
          })}
          <button type="button" onClick={() => addFree("libre-pp")} data-testid="session-add-libre-pp" className="chip tag">
            + Bloque libre · Pelota parada
          </button>
          <button type="button" onClick={() => addFree("libre-arq")} data-testid="session-add-libre-arq" className="chip tag">
            + Bloque libre · Arqueros
          </button>
        </div>
        <span className="text-[10.5px] text-[#8A8A98]">★ = rutina guardada para entrenamiento. Agregar o quitar acá no cambia los favoritos.</span>
      </div>

      {flash && (
        <div role="status" data-testid="session-flash" className="rounded-lg border border-[#2E4637] bg-[#101C15] px-3 py-2 text-[12px] text-[#C8D8CE] ts-screen">
          {flash}
        </div>
      )}

      {/* Bloques */}
      <div className="flex flex-col gap-3 ts-screen" data-testid="session-blocks">
        {draft.blocks.length === 0 && (
          <div data-testid="session-empty" className="rounded-lg border border-dashed border-[#343444] px-3 py-5 text-center text-[12px] text-[#8A8A98]">
            La sesión está vacía. Cargá las guardadas, la plantilla de ensayo o agregá bloques.
          </div>
        )}
        {draft.blocks.map((b, i) => {
          const idea = b.kind === "arsenal" && b.ideaId ? ARSENAL_IDEA_BY_ID[b.ideaId] : null;
          return (
            <article
              key={b.uid}
              data-testid="session-block"
              data-kind={b.kind}
              data-idea={b.ideaId ?? ""}
              className="rounded-xl border border-[#2A2A3A] bg-[#14141C] p-3 flex flex-col gap-2.5 min-w-0"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="flex items-start gap-2 min-w-0 flex-1">
                  <span className="shrink-0 inline-flex items-center justify-center w-6 h-6 rounded-full bg-[#C8FF3D] text-[#0B0B10] text-[12px] font-bold">
                    {i + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    {idea ? (
                      <>
                        <div className="text-[13px] font-bold text-white break-words">{idea.title}</div>
                        <div className="text-[11px] text-[#9A9AA8] break-words">{idea.matchLabel} · Zona: {idea.targetZone}</div>
                      </>
                    ) : (
                      <input
                        type="text"
                        value={b.title}
                        maxLength={80}
                        onChange={(e) => patchBlock(b.uid, { title: e.target.value })}
                        aria-label={`Nombre del bloque ${i + 1}`}
                        data-testid="session-block-title"
                        className={inputCls + " font-semibold"}
                      />
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button type="button" onClick={() => moveBlock(b.uid, -1)} disabled={i === 0} data-testid="session-move-up" aria-label={`Subir bloque ${i + 1}`} className={btnGhost + " px-2.5"}>
                    ↑
                  </button>
                  <button type="button" onClick={() => moveBlock(b.uid, 1)} disabled={i === draft.blocks.length - 1} data-testid="session-move-down" aria-label={`Bajar bloque ${i + 1}`} className={btnGhost + " px-2.5"}>
                    ↓
                  </button>
                  <button
                    type="button"
                    onClick={() => removeBlock(b.uid)}
                    data-testid="session-remove"
                    className="px-2.5 py-2 rounded-lg text-[12px] font-semibold border border-[#5A2E2E] bg-[#2A1616] text-[#FFB4B4] hover:border-[#FF6B6B]"
                  >
                    Quitar
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-[140px_160px_1fr] gap-2">
                <label className="flex flex-col gap-1 text-[11px] text-[#9A9AA8] min-w-0">
                  Duración
                  <select
                    value={b.minutes}
                    onChange={(e) => patchBlock(b.uid, { minutes: Number(e.target.value) })}
                    data-testid="session-minutes"
                    className={inputCls}
                  >
                    {SESSION_DURATIONS.map((m) => (
                      <option key={m} value={m}>
                        {m} min
                      </option>
                    ))}
                  </select>
                </label>
                <label className="flex flex-col gap-1 text-[11px] text-[#9A9AA8] min-w-0">
                  Foco principal
                  <select
                    value={b.focus}
                    onChange={(e) => patchBlock(b.uid, { focus: e.target.value as SessionFocus })}
                    data-testid="session-focus"
                    className={inputCls}
                  >
                    {SESSION_FOCUSES.map((f) => (
                      <option key={f} value={f}>
                        {f}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="flex flex-col gap-1 text-[11px] text-[#9A9AA8] min-w-0">
                  Consigna / ajuste del CT
                  <input
                    type="text"
                    value={b.note}
                    maxLength={NOTE_MAX}
                    placeholder="Ej.: Trabajar salida del arquero al 1.er palo"
                    onChange={(e) => patchBlock(b.uid, { note: e.target.value })}
                    data-testid="session-note"
                    className={inputCls}
                  />
                </label>
              </div>

              {idea && (
                <div className="flex flex-col gap-1.5 border-t border-[#232331] pt-2">
                  <a
                    href={idea.videoUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    data-testid="session-video-link"
                    className="self-start text-[11.5px] font-semibold text-[#C8FF3D] underline underline-offset-2"
                  >
                    Ver video oficial · {idea.videoTimeLabel} ↗
                  </a>
                  <p className="text-[11.5px] text-[#CFE0D5] break-words">
                    <strong className="text-[#9AB3A4]">Ejemplo ilustrativo hipotético:</strong> {idea.argentinaAdaptation.illustrativeExample}
                  </p>
                  <p className="text-[10px] text-[#8FA8BF] italic">{idea.argentinaAdaptation.illustrativeDisclaimer}</p>
                </div>
              )}
            </article>
          );
        })}
      </div>

      {/* Resumen y exportación */}
      <div className="rounded-xl border border-[#2E4637] bg-[#0F1813] p-3 sm:p-4 flex flex-col gap-3 ts-screen" data-testid="session-summary">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <label className="flex flex-col gap-1 text-[11px] text-[#9A9AA8] min-w-0">
            Título de la sesión
            <input
              type="text"
              value={draft.title}
              maxLength={120}
              onChange={(e) => setDraft((d) => ({ ...d, title: e.target.value }))}
              data-testid="session-title"
              className={inputCls}
            />
          </label>
          <label className="flex flex-col gap-1 text-[11px] text-[#9A9AA8] min-w-0">
            Fecha (opcional)
            <input
              type="date"
              value={draft.date}
              onChange={(e) => setDraft((d) => ({ ...d, date: e.target.value }))}
              data-testid="session-date"
              className={inputCls}
            />
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-[12.5px]">
          <span className="px-2.5 py-1 rounded-lg bg-[#13221A] border border-[#2B4636] text-[#CFE0D5]">
            Bloques: <strong data-testid="session-total-blocks" className="text-white">{draft.blocks.length}</strong>
          </span>
          <span className="px-2.5 py-1 rounded-lg bg-[#13221A] border border-[#2B4636] text-[#CFE0D5]">
            Minutos totales: <strong data-testid="session-total-minutes" className="text-[#C8FF3D]">{totalMinutes}</strong>
          </span>
        </div>
        <div className="flex flex-wrap gap-1.5" data-testid="session-focus-dist">
          {focusDist.map((f) => (
            <span key={f.focus} data-testid={`session-focus-${f.focus}`} data-minutes={f.minutes} className="text-[11px] px-2 py-1 rounded-full border border-[#343444] bg-[#181822] text-[#C4C4CF]">
              {f.focus}: {f.minutes} min · {f.count} bloque{f.count === 1 ? "" : "s"}
            </span>
          ))}
        </div>

        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={copyPlan} data-testid="session-copy" className="cta">
            {copied ? "Plan copiado ✓" : "Copiar plan de sesión"}
          </button>
          <button type="button" onClick={() => window.print()} data-testid="session-print" className={btnGhost}>
            Imprimir / PDF
          </button>
          <button type="button" onClick={clearSession} data-testid="session-clear" className={btnGhost}>
            Limpiar sesión
          </button>
        </div>
        {copied && (
          <span role="status" data-testid="session-copied" className="text-[11.5px] text-[#C8FF3D] font-semibold">
            Plan copiado
          </span>
        )}
        {copyError && <span className="text-[11.5px] text-[#FFB4B4]">{copyError}</span>}

        <details className="text-[11px] text-[#9A9AA8]">
          <summary className="cursor-pointer">Vista previa del plan en texto</summary>
          <pre data-testid="session-plan-preview" className="mt-2 whitespace-pre-wrap break-words rounded-lg border border-[#232331] bg-[#0B0B10] p-2.5 text-[11px] text-[#D4D4E0]">
            {planText}
          </pre>
        </details>

        <p className="text-[10.5px] text-[#8FA8BF] italic" data-testid="session-local-notice">
          Borrador local del CT guardado solo en este navegador: no modifica las rutinas guardadas para entrenamiento. «Limpiar sesión» borra únicamente este borrador local. Los ejemplos nominales son ilustrativos e hipotéticos, sujetos a criterio del CT.
        </p>
      </div>

      {/* Vista imprimible */}
      <div className="ts-print-only" aria-hidden="true">
        <h1 style={{ fontSize: "18pt", margin: 0 }}>{draft.title || DEFAULT_TITLE}</h1>
        {draft.date && <p style={{ margin: "4px 0" }}>Fecha: {formatDate(draft.date)}</p>}
        <p style={{ margin: "4px 0", fontStyle: "italic" }}>
          Borrador local del CT · hipótesis de ensayo sujeta a criterio del CT.
          {draft.fromTemplate ? " Incluye la plantilla de ensayo (borrador de ejemplo)." : ""}
        </p>
        <table>
          <thead>
            <tr>
              <th>#</th>
              <th>Bloque</th>
              <th>Min</th>
              <th>Foco</th>
              <th>Consigna / ajuste del CT</th>
            </tr>
          </thead>
          <tbody>
            {draft.blocks.map((b, i) => {
              const idea = b.kind === "arsenal" && b.ideaId ? ARSENAL_IDEA_BY_ID[b.ideaId] : null;
              return (
                <tr key={b.uid}>
                  <td>{i + 1}</td>
                  <td>
                    {blockLabel(b)}
                    {idea && (
                      <>
                        <br />
                        <a href={idea.videoUrl}>Video oficial ({idea.videoTimeLabel}): {idea.videoUrl}</a>
                        <br />
                        <em>Ejemplo ilustrativo hipotético: {idea.argentinaAdaptation.illustrativeExample}</em>
                      </>
                    )}
                  </td>
                  <td>{b.minutes}</td>
                  <td>{b.focus}</td>
                  <td>{b.note}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
        <p style={{ marginTop: "10px" }}>
          <strong>Resumen:</strong> {draft.blocks.length} bloque{draft.blocks.length === 1 ? "" : "s"} · {totalMinutes} min ·{" "}
          {focusDist.map((f) => `${f.focus} ${f.minutes} min`).join(" · ")}
        </p>
        <p style={{ fontSize: "9pt", fontStyle: "italic" }}>
          Ejemplos ilustrativos hipotéticos para ensayar (sujetos a criterio del CT; no afirman convocatoria ni disponibilidad).
        </p>
      </div>
    </section>
  );
}
