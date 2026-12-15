"use client";

import { useState } from "react";
import { APRENDIZAJE, A_CONFIRMAR, BLOQUES, RESTRICCIONES, TECNICAS, TECNICAS_GENERALES, bloqueLabel, sugerir, tecnicaLabel, trabajosDeBloque, type Metodologia } from "@/lib/training/metodologia";
import type { Observation } from "@/lib/training/types";

const NAME_KEY = "pf_entrenamiento_revisor";

function fmtWhen(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString("es-AR", { timeZone: "America/Buenos_Aires", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }) + " h (Buenos Aires)";
}

/**
 * Metodología de una acción de entrenamiento: bloque, técnica, restricciones y "¿Hubo aprendizaje?".
 * La app sugiere; el valor lo carga el cuerpo técnico (se agrega una fila nueva, nunca se pisa la anterior).
 */
export function MetodologiaPanel({ o, met, onSaved }: { o: Observation; met: Metodologia; onSaved: () => void }) {
  const sug = sugerir(o);
  const ann = met.anotacion;
  const [open, setOpen] = useState(false);
  const [bloque, setBloque] = useState<string>(met.bloque ?? "");
  const [tecnica, setTecnica] = useState<string>(met.tecnica ?? "");
  const [variante, setVariante] = useState<string>(met.variante ?? "");
  const [restr, setRestr] = useState<string[]>(met.restricciones);
  const [ap, setAp] = useState<string>(ann?.hubo_aprendizaje ?? "");
  const [err, setErr] = useState(ann?.error_detectado ?? "");
  const [corr, setCorr] = useState(ann?.correccion ?? "");
  const [plan, setPlan] = useState(ann?.planificacion ?? "");
  const [name, setName] = useState<string>(() => (typeof window !== "undefined" ? localStorage.getItem(NAME_KEY) ?? "" : ""));
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const variantes = TECNICAS.find((t) => t.id === tecnica)?.variantes ?? [];
  // Trabajos propios del bloque elegido (bloque Físico: Velocidad gestual, Coordinación).
  const trabajos = trabajosDeBloque(bloque);
  const tecnicaObj = TECNICAS.find((t) => t.id === tecnica);
  // Si se cambia el bloque y la opción elegida es propia de otro bloque, se limpia.
  function cambiarBloque(b: string) {
    setBloque(b);
    if (tecnicaObj?.bloques && !(tecnicaObj.bloques as string[]).includes(b)) {
      setTecnica("");
      setVariante("");
    }
  }

  async function save() {
    if (!name.trim()) {
      setMsg("Poné tu nombre para dejar registro de quién carga.");
      return;
    }
    setSaving(true);
    setMsg(null);
    try {
      localStorage.setItem(NAME_KEY, name.trim());
      const res = await fetch("/api/entrenamiento/metodologia", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          observation_id: o.id,
          bloque: bloque || null,
          tecnica: tecnica || null,
          tecnica_variante: variante || null,
          restricciones: restr,
          hubo_aprendizaje: ap || null,
          error_detectado: err,
          correccion: corr,
          planificacion: plan,
          annotated_by: name.trim(),
        }),
      });
      const j = await res.json();
      if (!res.ok) throw new Error(j?.error || "Error " + res.status);
      setMsg("Guardado. Queda registro de la carga anterior.");
      setOpen(false);
      onSaved();
    } catch (e) {
      setMsg(e instanceof Error ? e.message : String(e));
    } finally {
      setSaving(false);
    }
  }

  const tag = met.confirmado ? <span className="st lime">Cargado por el cuerpo técnico</span> : <span className="st amb">{A_CONFIRMAR}</span>;

  return (
    <div className="border border-[#24242e] rounded-[10px] p-3 bg-[#121218] grid gap-1.5" data-testid="metodologia-panel">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <b className="text-[12.5px]">Metodología</b>
        {tag}
      </div>
      <Row k="Bloque" v={bloqueLabel(met.bloque)} />
      <Row k="Técnica" v={tecnicaLabel(met.tecnica) + (met.variante ? " · " + met.variante : "")} />
      <Row k="Restricciones" v={met.restricciones.length ? met.restricciones.join(" · ") : "—"} />
      <Row
        k="¿Hubo aprendizaje?"
        v={ann?.hubo_aprendizaje ? APRENDIZAJE.find((x) => x.id === ann.hubo_aprendizaje)?.label ?? "—" : "Sin cargar (lo define el cuerpo técnico)"}
      />
      {ann?.error_detectado && <Row k="Error detectado" v={ann.error_detectado} />}
      {ann?.correccion && <Row k="Corrección" v={ann.correccion} />}
      {ann?.planificacion && <Row k="Planificación" v={ann.planificacion} />}
      {ann && <div className="text-[10.5px] text-[#6e6e7c]">Última carga: {ann.annotated_by} · {fmtWhen(ann.created_at)}</div>}
      {!met.confirmado && (
        <div className="text-[10.5px] text-[#6e6e7c]">
          Sugerencia de Pulso: {bloqueLabel(sug.bloque)} · {tecnicaLabel(sug.tecnica)}
          {sug.variante ? " · " + sug.variante : ""}. Equivalencias sin confirmar por Martín.
        </div>
      )}
      {!open ? (
        <button className="chip self-start mt-1" onClick={() => setOpen(true)}>
          {met.confirmado || ann ? "Editar metodología" : "Cargar metodología"}
        </button>
      ) : (
        <div className="grid gap-2 mt-1 text-[12px]">
          <label className="grid gap-0.5">
            <span className="text-[10.5px] text-[#8A8A98]">Bloque</span>
            <select className="pf-select" value={bloque} onChange={(e) => cambiarBloque(e.target.value)} data-testid="met-bloque">
              <option value="">—</option>
              {BLOQUES.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.label}
                </option>
              ))}
            </select>
          </label>
          {bloque !== "fisico" && (
            <p className="text-[10.5px] text-[#6e6e7c]">Para asignar un trabajo del bloque Físico (Velocidad gestual, Coordinación), elegí primero el bloque <b>Físico</b>.</p>
          )}
          <div className="grid grid-cols-2 gap-2">
            <label className="grid gap-0.5">
              <span className="text-[10.5px] text-[#8A8A98]">Técnica o trabajo</span>
              <select
                className="pf-select"
                value={tecnica}
                onChange={(e) => {
                  setTecnica(e.target.value);
                  setVariante("");
                }}
                data-testid="met-tecnica"
              >
                <option value="">—</option>
                <optgroup label="Técnicas">
                  {TECNICAS_GENERALES.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.label}
                    </option>
                  ))}
                </optgroup>
                {trabajos.length > 0 && (
                  <optgroup label={"Trabajos del bloque " + bloqueLabel(bloque)}>
                    {trabajos.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.label}
                      </option>
                    ))}
                  </optgroup>
                )}
                {/* valor vigente propio de otro bloque (no debería pasar): se muestra igual para no perderlo */}
                {tecnicaObj?.bloques && !trabajos.some((t) => t.id === tecnica) && <option value={tecnicaObj.id}>{tecnicaObj.label}</option>}
              </select>
            </label>
            <label className="grid gap-0.5">
              <span className="text-[10.5px] text-[#8A8A98]">Variante</span>
              <select className="pf-select" value={variante} onChange={(e) => setVariante(e.target.value)}>
                <option value="">—</option>
                {variantes.map((v) => (
                  <option key={v} value={v}>
                    {v}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div className="grid gap-0.5">
            <span className="text-[10.5px] text-[#8A8A98]">Restricciones (objetos y condiciones de la tarea)</span>
            <div className="flex gap-1 flex-wrap">
              {RESTRICCIONES.map((r) => (
                <button
                  key={r}
                  type="button"
                  className={"chip" + (restr.includes(r) ? " on" : "")}
                  onClick={() => setRestr((x) => (x.includes(r) ? x.filter((y) => y !== r) : [...x, r]))}
                >
                  {r}
                </button>
              ))}
            </div>
          </div>
          <div className="grid gap-0.5">
            <span className="text-[10.5px] text-[#8A8A98]">¿Hubo aprendizaje?</span>
            <div className="flex gap-1 flex-wrap">
              {APRENDIZAJE.map((x) => (
                <button key={x.id} type="button" className={"chip" + (ap === x.id ? " on" : "")} onClick={() => setAp(ap === x.id ? "" : x.id)}>
                  {x.label}
                </button>
              ))}
            </div>
          </div>
          <TextArea label="Error detectado" value={err} onChange={setErr} />
          <TextArea label="Corrección" value={corr} onChange={setCorr} />
          <TextArea label="Planificación (próxima tarea)" value={plan} onChange={setPlan} />
          <label className="grid gap-0.5">
            <span className="text-[10.5px] text-[#8A8A98]">Quién carga</span>
            <input className="pf-select" value={name} onChange={(e) => setName(e.target.value)} placeholder="Nombre del E.A." />
          </label>
          <div className="flex gap-2">
            <button className="cta" disabled={saving} onClick={() => void save()}>
              {saving ? "Guardando…" : "Guardar"}
            </button>
            <button className="chip" onClick={() => setOpen(false)}>
              Cancelar
            </button>
          </div>
        </div>
      )}
      {msg && <div className="text-[11px] text-[#ffc46b]">{msg}</div>}
    </div>
  );
}

function Row({ k, v }: { k: string; v: string }) {
  return (
    <div className="text-[12px]">
      <span className="text-[10.5px] uppercase tracking-wide text-[#8A8A98] mr-1.5">{k}</span>
      {v}
    </div>
  );
}

function TextArea({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <label className="grid gap-0.5">
      <span className="text-[10.5px] text-[#8A8A98]">{label}</span>
      <textarea className="pf-select min-h-[44px]" value={value} maxLength={500} onChange={(e) => onChange(e.target.value)} />
    </label>
  );
}
