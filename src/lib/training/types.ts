export type KeeperLetter = "A" | "B" | "C" | "D";
export type FinalKeeper = KeeperLetter | "descartada";
export type Estado = "asignado" | "dudoso" | "sin asignar";

export interface Observation {
  id: string;
  sort_order: number;
  camara: string;
  inicio_s: number;
  fin_s: number;
  tipo_tarea: string;
  arquero: KeeperLetter | null;
  estado: Estado;
  rasgo_referencia: string | null;
  observacion_s: number;
  accion: string | null;
  detalle: string | null;
  clip: string | null;
  nombre_arquero: string | null;
  fuente: string | null;
  validacion_referencia: string | null;
  validacion_accion: string | null;
  clip_path: string | null;
  thumb_path: string | null;
  side: "izquierda" | "derecha" | null;
  is_simultaneous: boolean;
  /** false = no es acción técnica del arquero (p. ej. el servicio): dato de la tarea, fuera de cola, videoteca y conteos */
  es_accion_arquero?: boolean;
  motivo_exclusion?: string | null;
}

export interface ObservationWithUrls extends Observation {
  clip_url?: string;
  thumb_url?: string;
}

export interface Keeper {
  letter: KeeperLetter;
  name: string;
  photo_path: string | null;
  photo_provisional: boolean;
  photo_url?: string;
}

export interface Validation {
  id: number;
  observation_id: string;
  suggestion_original: string | null;
  final_keeper: FinalKeeper;
  accion_original: string | null;
  accion_corregida: string | null;
  validated_by: string;
  validated_at: string;
  decision_ms: number | null;
  method: "individual" | "tanda";
  batch_id: string | null;
  test_run_id: string | null;
  undone: boolean;
  undone_at: string | null;
}

export interface NewValidationInput {
  observation_id: string;
  final_keeper: FinalKeeper;
  accion_corregida?: string | null;
  decision_ms?: number | null;
  method: "individual" | "tanda";
  batch_id?: string | null;
  test_run_id?: string | null;
}

/** Metodología cargada por el cuerpo técnico (solo se agregan filas; vale la última). */
export interface Annotation {
  id: number;
  observation_id: string;
  bloque: string | null;
  tecnica: string | null;
  tecnica_variante: string | null;
  restricciones: string[];
  hubo_aprendizaje: "si" | "parcial" | "no" | "a_reevaluar" | null;
  error_detectado: string | null;
  correccion: string | null;
  planificacion: string | null;
  annotated_by: string;
  created_at: string;
}

export type NewAnnotationInput = Omit<Annotation, "id" | "created_at">;

export interface TrainingState {
  /** Solo acciones del arquero (es_accion_arquero = true) */
  observations: ObservationWithUrls[];
  /** Filas que no son acción del arquero (servicios): se muestran como dato de la tarea */
  tareaDatos: Observation[];
  annotations: Annotation[];
  keepers: Keeper[];
  validations: Validation[];
  /** epoch ms en que vencen los links firmados */
  expiresAt: number;
}
