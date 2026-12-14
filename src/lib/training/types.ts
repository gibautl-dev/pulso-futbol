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

export interface TrainingState {
  observations: ObservationWithUrls[];
  keepers: Keeper[];
  validations: Validation[];
  /** epoch ms en que vencen los links firmados */
  expiresAt: number;
}
