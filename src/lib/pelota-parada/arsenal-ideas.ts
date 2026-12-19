export type ArsenalCornerId =
  | "arsenal-mun-01"
  | "arsenal-mun-02"
  | "arsenal-cry-01"
  | "arsenal-cry-02";

export interface ArsenalProfileSlot {
  role: string;
  profile: string;
}

export interface ArsenalCornerIdea {
  id: ArsenalCornerId;
  code: string;
  shortLabel: string;
  title: string;
  matchLabel: string;
  matchShort: string;
  dateLabel: string;
  cornerSide: "izquierda" | "derecha";
  taker: string;
  targetZone: string;
  actionSummary: string;
  videoUrl: string;
  videoTimeLabel: string;
  sharedVideoGroup: string;
  analysisUrl: string;
  analysisLabel: string;
  objective: string;
  howToDefend: string;
  argentinaAdaptation: {
    summary: string;
    profiles: ArsenalProfileSlot[];
    illustrativeExample: string;
    illustrativeDisclaimer: string;
    validationNote: string;
  };
}

export interface ArsenalComparePreset {
  id: "mun" | "cry";
  label: string;
  left: ArsenalCornerId;
  right: ArsenalCornerId;
  note: string;
}

export interface DefensivePatternOption {
  id: string;
  label: string;
  shortLabel: string;
  recommendedIds: ArsenalCornerId[];
  whyById: Record<string, string>;
  buildConditionalExplanation: (rival: string) => string;
}

export const ARSENAL_CORNER_IDEAS: ArsenalCornerIdea[] = [
  {
    id: "arsenal-mun-01",
    code: "Rutina 1",
    shortLabel: "Man United · 1.er palo (Rice → Timber)",
    title: "Rutina 1 · Anticipo al primer palo",
    matchLabel: "Arsenal 2–0 Manchester United (04/12/2024)",
    matchShort: "Arsenal 2–0 Man United",
    dateLabel: "04/12/2024",
    cornerSide: "izquierda",
    taker: "Declan Rice (diestro, cerrado)",
    targetZone: "Primer palo",
    actionSummary: "Rice a Timber, anticipo al primer palo.",
    videoUrl: "https://www.youtube.com/watch?v=8e_Uzi58hQc&t=36s",
    videoTimeLabel: "0:36",
    sharedVideoGroup: "Resumen oficial Arsenal 2–0 Man United",
    analysisUrl: "https://www.premierleague.com/en/news/4187115",
    analysisLabel: "Análisis oficial Premier League",
    objective:
      "Generar ventaja de llegada y altura en el primer palo atrayendo la densidad defensiva hacia el centro y segundo palo, para atacar con un envío tenso al punto de anticipo.",
    howToDefend:
      "Reforzar el vértice del primer palo con un cabeceador zonal agresivo al paso, no perder referencia visual en los arrastres del punto penal y proteger la línea de carrera corta del bloqueador hacia el arquero.",
    argentinaAdaptation: {
      summary:
        "Reproducible con un ejecutante diestro de golpeo tenso desde la izquierda, dos arrastres coordinados hacia el corazón del área y un especialista en anticipo corto atacando el primer palo.",
      profiles: [
        { role: "Ejecutante", profile: "Diestro con golpeo tenso y cerrado desde izquierda" },
        { role: "Arrastres (×2)", profile: "Perfiles de arrastre/pantalla hacia el punto penal" },
        { role: "Anticipo 1.er palo", profile: "Central o mediocampista explosivo con timing aéreo" },
        { role: "Fijador área chica", profile: "Perfil físico fijando referencia cercana al arquero" },
      ],
      illustrativeExample: "Mac Allister lanza y Cuti Romero anticipa al primer palo.",
      illustrativeDisclaimer: "Ejemplo ilustrativo hipotético para ensayar (sujeto a criterio del CT; no afirma convocatoria ni disponibilidad).",
      validationNote: "Perfiles orientativos; asignación de nombres sujeta a criterio y validación del cuerpo técnico.",
    },
  },
  {
    id: "arsenal-mun-02",
    code: "Rutina 2",
    shortLabel: "Man United · 2.º palo y desvío (Saka → Partey → Saliba)",
    title: "Rutina 2 · Segundo palo y desvío interior",
    matchLabel: "Arsenal 2–0 Manchester United (04/12/2024)",
    matchShort: "Arsenal 2–0 Man United",
    dateLabel: "04/12/2024",
    cornerSide: "derecha",
    taker: "Bukayo Saka (zurdo, cerrado)",
    targetZone: "Segundo palo → área chica",
    actionSummary: "Saka al segundo palo, cabezazo de Partey al centro y desvío en Saliba.",
    videoUrl: "https://www.youtube.com/watch?v=8e_Uzi58hQc&t=78s",
    videoTimeLabel: "1:18",
    sharedVideoGroup: "Resumen oficial Arsenal 2–0 Man United",
    analysisUrl: "https://www.premierleague.com/en/news/4187115",
    analysisLabel: "Análisis oficial Premier League",
    objective:
      "Explotar el espacio liberado en el segundo palo cuando la defensa se hunde para proteger el primer palo, convirtiendo el envío en una segunda pelota frontal hacia el área chica.",
    howToDefend:
      "Sostener cobertura aérea activa en el segundo palo sin colapsar toda la línea al primer envío, vigilar la segunda jugada en el área chica y liberar al arquero para cortar o reubicarse rápido ante el cabezazo cruzado.",
    argentinaAdaptation: {
      summary:
        "Eficaz cuando el ejecutante zurdo desde derecha puede colgar un balón pasado al segundo palo para que un cabeceador dominante la baje al centro y otro perfil ataque el desvío.",
      profiles: [
        { role: "Ejecutante", profile: "Zurdo con rosca cerrada desde derecha" },
        { role: "Asistidor 2.º palo", profile: "Perfil dominante aéreo atacando el palo opuesto" },
        { role: "Finalizador / desvío", profile: "1–2 perfiles de llegada frontal en área chica" },
        { role: "Cobertura rebote", profile: "Perfil rápido en medialuna para segunda pelota" },
      ],
      illustrativeExample: "Messi lanza al segundo palo, Otamendi baja al centro y Lautaro Martínez cierra el desvío.",
      illustrativeDisclaimer: "Ejemplo ilustrativo hipotético para ensayar (sujeto a criterio del CT; no afirma convocatoria ni disponibilidad).",
      validationNote: "Perfiles orientativos; asignación de nombres sujeta a criterio y validación del cuerpo técnico.",
    },
  },
  {
    id: "arsenal-cry-01",
    code: "Rutina 3",
    shortLabel: "Crystal Palace · Arrastres a Gabriel (Rice)",
    title: "Rutina 3 · Arrastres y liberación al segundo palo",
    matchLabel: "Arsenal 5–0 Crystal Palace (20/01/2024)",
    matchShort: "Arsenal 5–0 Crystal Palace",
    dateLabel: "20/01/2024",
    cornerSide: "izquierda",
    taker: "Declan Rice (diestro, combado)",
    targetZone: "Segundo palo liberado",
    actionSummary: "Rice, arrastres de Trossard y Saliba para liberar a Gabriel al segundo palo.",
    videoUrl: "https://www.youtube.com/watch?v=ToHIZAsCTAg&t=0s",
    videoTimeLabel: "0:00",
    sharedVideoGroup: "Resumen oficial Arsenal 5–0 Crystal Palace",
    analysisUrl: "https://www.premierleague.com/en/news/3865986",
    analysisLabel: "Análisis oficial Premier League",
    objective:
      "Despejar el pasillo hacia el segundo palo mediante dos arrastres simultáneos que bloquean o distraen a los marcadores individuales, aislando al mejor cabeceador en carrera limpia.",
    howToDefend:
      "Comunicar cambios de marca inmediatos ante pantallas para no quedar enganchado en los arrastres, escalonar un defensor zonal en el segundo palo que ataque la trayectoria y despejar el carril de salida del arquero.",
    argentinaAdaptation: {
      summary:
        "Pensada para aislar al principal cabeceador entrando desde atrás al segundo palo mientras dos compañeros limpian la marca en primer palo y centro.",
      profiles: [
        { role: "Ejecutante", profile: "Diestro con envío combado preciso al segundo palo" },
        { role: "Arrastre corto", profile: "Perfil ágil arrastrando marca hacia primer palo" },
        { role: "Pantalla central", profile: "Perfil físico fijando al perseguidor en el centro" },
        { role: "Cabeceador liberado", profile: "Central dominante entrando en carrera desde atrás" },
      ],
      illustrativeExample: "Mac Allister lanza, Julián Álvarez y Lautaro arrastran marcas y Cuti Romero llega liberado atrás.",
      illustrativeDisclaimer: "Ejemplo ilustrativo hipotético para ensayar (sujeto a criterio del CT; no afirma convocatoria ni disponibilidad).",
      validationNote: "Perfiles orientativos; asignación de nombres sujeta a criterio y validación del cuerpo técnico.",
    },
  },
  {
    id: "arsenal-cry-02",
    code: "Rutina 4",
    shortLabel: "Crystal Palace · En espejo (Saka → Gabriel / Henderson)",
    title: "Rutina 4 · En espejo desde la otra esquina",
    matchLabel: "Arsenal 5–0 Crystal Palace (20/01/2024)",
    matchShort: "Arsenal 5–0 Crystal Palace",
    dateLabel: "20/01/2024",
    cornerSide: "derecha",
    taker: "Bukayo Saka (zurdo, en espejo)",
    targetZone: "Segundo palo en espejo + rebote",
    actionSummary: "En espejo desde la otra esquina, Saka a Gabriel y rebote en Henderson.",
    videoUrl: "https://www.youtube.com/watch?v=ToHIZAsCTAg&t=28s",
    videoTimeLabel: "0:28",
    sharedVideoGroup: "Resumen oficial Arsenal 5–0 Crystal Palace",
    analysisUrl: "https://www.premierleague.com/en/news/3865986",
    analysisLabel: "Análisis oficial Premier League",
    objective:
      "Replicar el mismo patrón de liberación desde el perfil contrario para impedir que la defensa ajuste solo a una esquina, forzando dudas en el arquero y en los cambios de marca en ambos lados.",
    howToDefend:
      "Trabajar las coberturas de forma simétrica en ambas esquinas, evitar que el bloqueo inmediato al arquero le impida atacar el envío cerrado y sostener la referencia sobre el cabeceador principal aunque cambie el lado del saque.",
    argentinaAdaptation: {
      summary:
        "Permite entrenar una sola lógica colectiva replicable en ambos perfiles (diestro izquierda / zurdo derecha), multiplicando incertidumbre defensiva con mínima carga cognitiva.",
      profiles: [
        { role: "Ejecutante espejo", profile: "Zurdo desde derecha con golpeo cerrado" },
        { role: "Fijación área chica", profile: "Perfiles de bloqueo limpio sin falta sobre el arco" },
        { role: "Cabeceador principal", profile: "Perfil dominante atacando el palo opuesto en carrera" },
        { role: "Cazador de rebote", profile: "Perfil atento al rebote corto del arquero" },
      ],
      illustrativeExample: "Messi lanza en espejo desde la otra esquina con esos arrastres y Cuti Romero ataca el segundo palo.",
      illustrativeDisclaimer: "Ejemplo ilustrativo hipotético para ensayar (sujeto a criterio del CT; no afirma convocatoria ni disponibilidad).",
      validationNote: "Perfiles orientativos; asignación de nombres sujeta a criterio y validación del cuerpo técnico.",
    },
  },
];

export const ARSENAL_IDEA_BY_ID: Record<ArsenalCornerId, ArsenalCornerIdea> = Object.fromEntries(
  ARSENAL_CORNER_IDEAS.map((item) => [item.id, item]),
) as Record<ArsenalCornerId, ArsenalCornerIdea>;

export function isArsenalCornerId(v: unknown): v is ArsenalCornerId {
  return typeof v === "string" && v in ARSENAL_IDEA_BY_ID;
}

export const ARSENAL_COMPARE_PRESETS: ArsenalComparePreset[] = [
  {
    id: "mun",
    label: "Par 1 · Man United (1.er palo vs 2.º palo)",
    left: "arsenal-mun-01",
    right: "arsenal-mun-02",
    note: "Mismo partido y resumen oficial: Arsenal alterna ataque directo al primer palo desde la izquierda (Rice → Timber) con envío al segundo palo y segunda pelota interior desde la derecha (Saka → Partey → Saliba).",
  },
  {
    id: "cry",
    label: "Par 2 · Crystal Palace (Rutina en espejo)",
    left: "arsenal-cry-01",
    right: "arsenal-cry-02",
    note: "Mismo mecanismo de arrastres y liberación para Gabriel replicado desde ambas esquinas (Rice izquierda vs Saka derecha), obligando a defender pantallas y salidas del arquero en espejo.",
  },
];

export const RIVAL_CONTEXT_OPTIONS = [
  "Brasil",
  "Uruguay",
  "Paraguay",
  "Otro rival a evaluar",
] as const;

export const DEFENSIVE_PATTERN_OPTIONS: DefensivePatternOption[] = [
  {
    id: "near-post-overload",
    label: "Sobrecarga zonal en primer palo / espacio atrás",
    shortLabel: "Sobrecarga en 1.er palo",
    recommendedIds: ["arsenal-mun-02", "arsenal-cry-01"],
    whyById: {
      "arsenal-mun-02":
        "Saltea la densidad del primer palo con rosca al segundo palo para generar una bajada interior hacia el área chica.",
      "arsenal-cry-01":
        "Usa dos arrastres hacia el primer palo/centro para acentuar la atracción y liberar al cabeceador atrás.",
    },
    buildConditionalExplanation: (rival) =>
      `Si el cuerpo técnico observa en ${rival} una sobrecarga zonal muy marcada en el primer palo que deja espalda libre en el poste opuesto, conviene priorizar envíos pasados al segundo palo con segunda jugada interior (Rutina 2) o arrastres coordinados para liberar un cabeceador entrando desde atrás (Rutina 3).`,
  },
  {
    id: "man-marking-screens",
    label: "Marca individual o mixta vulnerable a arrastres y pantallas",
    shortLabel: "Marca individual / pantallas",
    recommendedIds: ["arsenal-cry-01", "arsenal-cry-02", "arsenal-mun-01"],
    whyById: {
      "arsenal-cry-01":
        "Doble arrastre (Trossard + Saliba) diseñado específicamente para enganchar perseguidores y limpiar el carril de Gabriel.",
      "arsenal-cry-02":
        "Reproduce la misma pantalla en espejo desde la otra esquina si el rival intenta ajustar solo por un perfil.",
      "arsenal-mun-01":
        "El pelotón inicial en segundo palo arrastra marcas individuales y abre la diagonal corta al primer palo.",
    },
    buildConditionalExplanation: (rival) =>
      `Si el cuerpo técnico observa en ${rival} persecuciones individuales rígidas o demoras en el cambio de marca ante pantallas, las rutinas con arrastres coordinados en espejo (Rutinas 3 y 4) y el desmarque corto al primer palo (Rutina 1) maximizan la separación del cabeceador.`,
  },
  {
    id: "deep-block-second-ball",
    label: "Bloque defensivo hundido que concede segunda pelota en área chica",
    shortLabel: "Bloque hundido / 2.ª pelota",
    recommendedIds: ["arsenal-mun-02", "arsenal-cry-02"],
    whyById: {
      "arsenal-mun-02":
        "Transforma el córner en un pase aéreo al corazón del área chica (Partey → Saliba) donde un bloque hundido pierde orientación.",
      "arsenal-cry-02":
        "Ataca cerrado sobre el arquero y carga el área chica para aprovechar rebotes cortos tras el primer contacto.",
    },
    buildConditionalExplanation: (rival) =>
      `Si el cuerpo técnico observa en ${rival} un bloque muy hundido cerca del área chica que suele ceder segundas pelotas tras el primer despeje o desvío, el envío al segundo palo con bajada interior (Rutina 2) y la rutina en espejo cargando el rebote sobre el arquero (Rutina 4) ofrecen la mayor amenaza.`,
  },
  {
    id: "keeper-constrained-both-sides",
    label: "Arquero con salida condicionada en envíos cerrados desde ambas esquinas",
    shortLabel: "Arquero condicionado",
    recommendedIds: ["arsenal-cry-02", "arsenal-mun-01"],
    whyById: {
      "arsenal-cry-02":
        "Envío cerrado en espejo que fija el área chica y exige al arquero decidir bajo tráfico, generando rebotes peligrosos.",
      "arsenal-mun-01":
        "Envío tenso al primer palo con fijador cerca del arquero que reduce el tiempo de reacción para salir a cortar.",
    },
    buildConditionalExplanation: (rival) =>
      `Si el cuerpo técnico observa en ${rival} un arquero con salida condicionada ante envíos cerrados en tráfico desde ambos perfiles, conviene combinar el ataque tenso al primer palo (Rutina 1) con la rutina cerrada en espejo al segundo palo (Rutina 4) para exigirle decisiones opuestas.`,
  },
];
