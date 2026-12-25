import Link from "next/link";
import { AppShell } from "@/components/AppShell";
import { TRAINING_PENDING_MESSAGE, trainingConfigMissing } from "@/lib/training/config";
import { cameraLabel, currentDecisions, fmtTime, KEEPER_ORDER, perKeeperCounts, progress } from "@/lib/training/logic";
import { loadTrainingState } from "@/lib/training/store";
import { A_CONFIRMAR, bloqueLabel, sugerir } from "@/lib/training/metodologia";
import type { TrainingState } from "@/lib/training/types";

export const dynamic = "force-dynamic";

interface DrillRow {
  camara: string;
  tipo_tarea: string;
  inicio_s: number;
  fin_s: number;
  total: number;
  prioritarias: number;
  simultaneas: number;
  decididas: number;
}

export default async function EntrenamientoPage() {
  if (trainingConfigMissing().length) {
    return (
      <AppShell crumb="Entrenamiento" crumbCurrent="Resumen" path="/entrenamiento">
        <div className="card p-5 text-[13px] text-[#ffc46b]">{TRAINING_PENDING_MESSAGE}</div>
      </AppShell>
    );
  }
  let state: TrainingState | null = null;
  let error: string | null = null;
  try {
    state = await loadTrainingState({ withClips: false });
  } catch (e) {
    console.error("entrenamiento", e instanceof Error ? e.message : e);
    error = "No se pudieron cargar los datos de entrenamiento.";
  }
  if (!state) {
    return (
      <AppShell crumb="Entrenamiento" crumbCurrent="Resumen" path="/entrenamiento">
        <div className="card p-5 text-[13px] text-[#ffc46b]">{error}</div>
      </AppShell>
    );
  }
  const decided = currentDecisions(state.validations);
  const stats = progress(state.observations, state.validations);
  const perKeeper = perKeeperCounts(state.validations);
  const drills = new Map<string, DrillRow>();
  for (const o of state.observations) {
    const key = o.camara + "|" + o.tipo_tarea + "|" + o.inicio_s;
    const d =
      drills.get(key) ??
      { camara: o.camara, tipo_tarea: o.tipo_tarea, inicio_s: o.inicio_s, fin_s: o.fin_s, total: 0, prioritarias: 0, simultaneas: 0, decididas: 0 };
    d.total++;
    if (o.estado !== "asignado") d.prioritarias++;
    if (o.is_simultaneous) d.simultaneas++;
    if (decided.has(o.id)) d.decididas++;
    drills.set(key, d);
  }
  const cams = [...new Set([...drills.values()].map((d) => d.camara))].sort();

  return (
    <AppShell crumb="Entrenamiento" crumbCurrent="Resumen" path="/entrenamiento" pill="Confidencial · entrenamiento de arqueros">
      <div className="flex items-end justify-between gap-3 flex-wrap">
        <div>
          <h1 className="text-[21px] font-bold tracking-tight">Entrenamiento de arqueros</h1>
          <p className="text-[11.5px] text-[#8A8A98] mt-1">
            Sesión con 4 archivos de cámara (1A, 1B, 1C y 2) · fecha y sincronía entre cámaras pendientes de confirmar · registros por archivo
          </p>
        </div>
        <div className="flex gap-2 flex-wrap">
          <Link href="/entrenamiento/arqueros" className="cta">Videoteca por arquero ({stats.validated} validadas)</Link>
          <Link href="/entrenamiento/revision" className="chip">Revisar acciones ({stats.priorityPending} prioritarias)</Link>
        </div>
      </div>

      <div className="grid gap-3 lg:grid-cols-2">
        {cams.map((c) => (
          <div key={c} className="card p-3 sm:p-4 min-w-0">
            <div className="flex items-center gap-2 mb-2">
              <span className="tg">{cameraLabel(c)}</span>
              <span className="text-[11px] text-[#8A8A98]">archivo camara_{c}.mp4</span>
            </div>
            <div className="overflow-x-auto max-w-full">
            <table className="w-full text-[11px] sm:text-[12px]">
              <thead className="text-[#8A8A98] text-left text-[10px] sm:text-[10.5px]">
                <tr>
                  <th className="py-1 pr-1.5 sm:pr-2">Tarea (sugerida)</th>
                  <th className="pr-1.5 sm:pr-2">Bloque · restricciones</th>
                  <th className="pr-1.5 sm:pr-2">Tramo</th>
                  <th className="pr-1.5 sm:pr-2 text-right">Acciones</th>
                  <th className="text-right">Revisadas</th>
                </tr>
              </thead>
              <tbody>
                {[...drills.values()]
                  .filter((d) => d.camara === c)
                  .sort((a, b) => a.inicio_s - b.inicio_s)
                  .map((d) => (
                    <tr key={d.tipo_tarea + d.inicio_s} className="border-t border-[#24242e]">
                      <td className="py-1.5 pr-1.5 sm:pr-2">
                        {d.tipo_tarea}
                        {d.simultaneas ? <span className="tg amb ml-1.5">parejas</span> : null}
                      </td>
                      <td className="pr-1.5 sm:pr-2 text-[11px] text-[#a9a9b6]">
                        {(() => {
                          const sg = sugerir({ accion: null, tipo_tarea: d.tipo_tarea, is_simultaneous: false, side: null });
                          return bloqueLabel(sg.bloque) + (sg.restricciones.length ? " · " + sg.restricciones.join(", ") : "");
                        })()}
                      </td>
                      <td className="pr-1.5 sm:pr-2 tabular-nums text-[#a9a9b6]">
                        {fmtTime(d.inicio_s)}–{fmtTime(Math.round(d.fin_s))}
                      </td>
                      <td className="pr-1.5 sm:pr-2 text-right tabular-nums">{d.total}</td>
                      <td className="text-right tabular-nums">
                        {d.decididas}/{d.total}
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
            </div>
          </div>
        ))}
      </div>

      <div className="card p-4 text-[12px] text-[#a9a9b6] grid gap-1.5" data-testid="estructura-sesion">
        <div className="text-[13px] font-semibold text-[#ededf2]">Estructura de la sesión</div>
        <div className="flex gap-1.5 flex-wrap">
          {["Calentamiento", "Lúdico", "Analítico", "Físico", "Situacional", "Integrado"].map((b) => (
            <span key={b} className={"chip" + (b === "Analítico" ? " on" : "")}>{b}</span>
          ))}
        </div>
        <p className="text-[11px]">
          Los 7 ejercicios filmados se ven como trabajo de gesto aislado: Pulso sugiere el bloque <b>Analítico</b> ({A_CONFIRMAR}). Los objetos del ejercicio (muñecos,
          pantalla, estacas, parejas) se muestran como <b>restricciones</b> de la tarea. Bloque, técnica y «¿Hubo aprendizaje?» los carga el cuerpo técnico desde la videoteca.
        </p>
        {state.tareaDatos.length > 0 && (
          <p className="text-[11px] text-[#ffc46b]">
            {state.tareaDatos.length} servicios (envíos a izquierda o derecha) quedan como dato de la tarea: no son acción técnica del arquero, así que no entran en la cola, la
            videoteca ni los conteos. No se borró nada: las decisiones anteriores siguen guardadas.
          </p>
        )}
      </div>

      <div className="grid gap-3 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        <div className="card p-4 min-w-0">
          <div className="text-[13px] font-semibold">Acciones validadas por arquero</div>
          <div className="text-[10.5px] text-[#ffc46b] mt-0.5">Sin depurar duplicados entre cámaras · solo decisiones del cuerpo técnico, sin descartadas</div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mt-3">
            {KEEPER_ORDER.map((L) => {
              const k = state!.keepers.find((x) => x.letter === L);
              return (
                <Link key={L} href={"/entrenamiento/arqueros?arquero=" + L} className="text-center block rounded-md hover:opacity-90" title={"Ver clips de " + (k?.name ?? L)}>
                  <div className="w-full aspect-[2/3] rounded-md overflow-hidden bg-[#0e0e12]">
                    {k?.photo_url && <img src={k.photo_url} alt={k.name} className="w-full h-full object-cover" />}
                  </div>
                  <div className="text-[18px] font-extrabold tabular-nums mt-1.5">{perKeeper[L]}</div>
                  <div className="text-[11px] leading-tight">{k?.name ?? L}</div>
                </Link>
              );
            })}
          </div>
          <div className="text-[10px] text-[#6e6e7c] mt-2">Fotos de referencia provisorias, tomadas de la cámara 1A.</div>
        </div>
        <div className="card p-4 text-[12px] leading-relaxed text-[#a9a9b6]">
          <div className="text-[13px] font-semibold text-[#ededf2]">Cómo se usa</div>
          <ul className="list-disc pl-4 mt-2 grid gap-1">
            <li>Los cortes y nombres de ejercicio son sugeridos (ChatGPT + Pulso): se confirman con el cuerpo técnico.</li>
            <li>
              {stats.total} observaciones · {stats.validated} validadas · {stats.descartadas} descartadas · {stats.pending} pendientes.
            </li>
            <li>Las sugerencias de arquero no cuentan como dato hasta que alguien del cuerpo técnico las valida.</li>
            <li>Los instantes con dos arqueros a la vez se revisan de a uno, nunca en tanda.</li>
            <li>El criterio final es del cuerpo técnico.</li>
          </ul>
        </div>
      </div>
    </AppShell>
  );
}
