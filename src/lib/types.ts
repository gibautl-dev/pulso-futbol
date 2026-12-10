export type PlayerRole = "arquero" | "defensor" | "volante" | "delantero" | "equipo";
export type Category = "arqueros" | "pelota_parada";
export type Period = "1T" | "2T";
export type Availability = "disponible" | "duda" | "no_disponible";

export type ActionKey =
  | "atajada_primer_palo"
  | "atajada_mano_cambiada"
  | "atajada_mano_a_mano"
  | "salida_aerea"
  | "salida_pies"
  | "distribucion_presion"
  | "penal"
  | "corner_favor_cerrado"
  | "corner_favor_abierto"
  | "corner_favor_corto"
  | "corner_favor_primer_palo"
  | "corner_favor_segundo_palo"
  | "corner_favor_centro"
  | "corner_contra_cerrado"
  | "corner_contra_abierto"
  | "corner_contra_corto"
  | "corner_contra_primer_palo"
  | "corner_contra_segundo_palo"
  | "tiro_libre_lateral"
  | "tiro_libre_frontal"
  | "marca_zona"
  | "gol_recibido";

export type FilterGroup = {
  id: "arqueros" | "pelota_parada";
  label: string;
  subgroups: { id: string; label: string; actions: ActionKey[] }[];
};

export type DataSource = "real" | "sample";

export type Player = {
  id: string;
  shirtNumber: number;
  displayName: string;
  role: PlayerRole;
  positionLabel: string;
  sampleClub: string;
  squad: string;
  availability: Availability;
  minutesLast6: number;
  loadIndex: number;
  loadLabel: string;
  distanceKm: number | null;
  sprintsPerMatch: number | null;
  startsLast6: number;
  initials: string;
  source?: DataSource;
};

export type Match = {
  id: string;
  label: string;
  sequence: number;
  videoPath: string;
  durationSeconds: number;
  source?: DataSource;
  notes?: string;
};

export type EventClip = {
  id: string;
  matchId: string;
  playerId: string;
  category: Category;
  action: ActionKey;
  title: string;
  detail: string;
  period: Period;
  matchClock: string;
  matchClockSeconds: number;
  videoSeekSeconds: number;
  clipDurationSeconds: number;
  tags: string[];
  pressure: boolean;
  source?: DataSource;
  clipPath?: string;
  actionOffsetSeconds?: number;
  sourceVideoTimecode?: string;
};

export type Metric = {
  key: string;
  label: string;
  window: string;
  actionFilter: ActionKey | ActionKey[] | null;
  values: Record<string, { label: string; numeric: number }>;
};

export type EnvironmentSignal = {
  playerId: string;
  title: string;
  subtitle: string;
  kind: "calendario" | "agenda" | "medios" | "medico" | "club";
};

export type WorkloadPoint = {
  playerId: string;
  matchId: string;
  minutes: number;
  loadValue: number;
};

export type Fixture = {
  generatedAt: string;
  notice: string;
  players: Player[];
  matches: Match[];
  events: EventClip[];
  metrics: Metric[];
  environment: EnvironmentSignal[];
  workload: WorkloadPoint[];
};

export type AskResult = {
  query: string;
  clips: EventClip[];
  draft: string;
  highlights: string[];
  source: "deterministic" | "openai";
  notice: string;
};
