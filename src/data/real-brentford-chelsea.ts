import type { EventClip, Match, Player } from "@/lib/types";

export const DIBU_ID = "gk-dibu";
export const REAL_MATCH_ID = "m-brentford-chelsea-2026-09-18";

export const realPlayer: Player = {
  id: DIBU_ID,
  shirtNumber: 1,
  displayName: "Emiliano Martínez",
  role: "arquero",
  positionLabel: "Arquero",
  sampleClub: "Chelsea FC",
  squad: "Plantel mayor",
  availability: "disponible",
  minutesLast6: 90,
  loadIndex: 0,
  loadLabel: "1 partido analizado",
  distanceKm: null,
  sprintsPerMatch: null,
  startsLast6: 1,
  initials: "EM",
  source: "real",
};

export const realMatch: Match = {
  id: REAL_MATCH_ID,
  label: "Brentford 3-0 Chelsea (18 sep 2026)",
  sequence: 7,
  videoPath: "/clips/real/03_h1_atajada_yarmoliuk_36.mp4",
  durationSeconds: 16,
  source: "real",
  notes:
    "Premier League Fecha 5. 9 clips reales verificados en imagen de Emiliano Martínez. Conteos de 1 solo partido analizado; no son promedios ni una ventana de 6 partidos.",
};

type RealEvent = EventClip & {
  source: "real";
  clipPath: string;
  actionOffsetSeconds: number;
  sourceVideoTimecode: string;
};

function ev(partial: RealEvent): RealEvent {
  return partial;
}

export const realEvents: EventClip[] = [
  ev({
    id: "clip-01-h1-corner-contra-21",
    matchId: REAL_MATCH_ID,
    playerId: DIBU_ID,
    category: "pelota_parada",
    action: "corner_contra_primer_palo",
    title: "Córner en contra 21:12",
    detail:
      "Córner en contra ejecutado desde la izquierda. Dibu (#1, verde) se posiciona cerca del primer palo; el centro llega al área chica (~21:12) y la defensa despeja. No hay remate claro al arco.",
    period: "1T",
    matchClock: "21:12",
    matchClockSeconds: 1272,
    videoSeekSeconds: 8,
    clipDurationSeconds: 16,
    tags: ["corner_contra", "dibu", "1T", "verificado", "brentford", "chelsea"],
    pressure: false,
    source: "real",
    clipPath: "/clips/real/01_h1_corner_contra_21.mp4",
    actionOffsetSeconds: 8,
    sourceVideoTimecode: "21:58",
  }),
  ev({
    id: "clip-02-h1-corner-contra-22",
    matchId: REAL_MATCH_ID,
    playerId: DIBU_ID,
    category: "pelota_parada",
    action: "corner_contra_primer_palo",
    title: "Córner en contra 22:24",
    detail:
      "Segundo córner en contra consecutivo, mismo lado. Dibu en el área chica; el centro (~22:24) es despejado por la defensa. No hay remate claro al arco.",
    period: "1T",
    matchClock: "22:24",
    matchClockSeconds: 1344,
    videoSeekSeconds: 8,
    clipDurationSeconds: 16,
    tags: ["corner_contra", "dibu", "1T", "verificado", "brentford", "chelsea"],
    pressure: false,
    source: "real",
    clipPath: "/clips/real/02_h1_corner_contra_22.mp4",
    actionOffsetSeconds: 8,
    sourceVideoTimecode: "23:10",
  }),
  ev({
    id: "clip-03-h1-atajada-yarmoliuk-36",
    matchId: REAL_MATCH_ID,
    playerId: DIBU_ID,
    category: "arqueros",
    action: "atajada_primer_palo",
    title: "Atajada de Yarmoliuk, abajo a la izquierda (36:11)",
    detail:
      "Remate de Yarmoliuk abajo a la izquierda. Al 36:09 Dibu está parado en el arco; al 36:11 ya está en el césped habiendo intervenido, y al 36:13 sostiene el balón asegurado en el piso.",
    period: "1T",
    matchClock: "36:11",
    matchClockSeconds: 2171,
    videoSeekSeconds: 8,
    clipDurationSeconds: 16,
    tags: ["atajada", "yarmoliuk", "dibu", "1T", "verificado", "brentford", "chelsea"],
    pressure: false,
    source: "real",
    clipPath: "/clips/real/03_h1_atajada_yarmoliuk_36.mp4",
    actionOffsetSeconds: 8,
    sourceVideoTimecode: "36:57",
  }),
  ev({
    id: "clip-04-h1-atajada-lewispotter-42",
    matchId: REAL_MATCH_ID,
    playerId: DIBU_ID,
    category: "arqueros",
    action: "atajada_mano_cambiada",
    title: "Atajada de Lewis-Potter, ángulo alto (42:15)",
    detail:
      "Remate de Keane Lewis-Potter (#23) desde ángulo. Al 42:15 el balón va al arco y Dibu interviene; al 42:18 ya lo tiene en las manos. La señal después corta a close-up de Lewis-Potter y a una cámara detrás del arco.",
    period: "1T",
    matchClock: "42:15",
    matchClockSeconds: 2535,
    videoSeekSeconds: 8,
    clipDurationSeconds: 16,
    tags: ["atajada", "lewis-potter", "dibu", "1T", "verificado", "brentford", "chelsea"],
    pressure: false,
    source: "real",
    clipPath: "/clips/real/04_h1_atajada_lewispotter_42.mp4",
    actionOffsetSeconds: 8,
    sourceVideoTimecode: "43:01",
  }),
  ev({
    id: "clip-05-h2-distribucion-58",
    matchId: REAL_MATCH_ID,
    playerId: DIBU_ID,
    category: "arqueros",
    action: "distribucion_presion",
    title: "Distribución de Dibu desde el área (57:51)",
    detail:
      "Dibu, con el balón en las manos en su área y un compañero (#6) cerca, levanta la vista y pone el juego en marcha (~57:51). En la toma ancha siguiente el balón ya está en juego en el mediocampo. No se confirma en imagen el destinatario final.",
    period: "2T",
    matchClock: "57:51",
    matchClockSeconds: 3471,
    videoSeekSeconds: 8,
    clipDurationSeconds: 16,
    tags: ["distribucion", "dibu", "2T", "verificado", "brentford", "chelsea"],
    pressure: true,
    source: "real",
    clipPath: "/clips/real/05_h2_distribucion_58.mp4",
    actionOffsetSeconds: 8,
    sourceVideoTimecode: "14:27",
  }),
  ev({
    id: "clip-06-h2-corner-gol-1-0-60",
    matchId: REAL_MATCH_ID,
    playerId: DIBU_ID,
    category: "pelota_parada",
    action: "corner_contra_abierto",
    title: "Córner en contra y gol 1-0 (59:48)",
    detail:
      "Lewis-Potter habilita el córner (~59:40, balón en las manos). En vivo, sobre el 59:47-59:48 el balón llega al área de Dibu y se convierte el 1-0. En la repetición posterior se ve a Mikkel Damsgaard (#24) ejecutando el córner y la definición en el área. Siguen festejos de Brentford y gesto de Fofana.",
    period: "2T",
    matchClock: "59:48",
    matchClockSeconds: 3588,
    videoSeekSeconds: 12,
    clipDurationSeconds: 18,
    tags: ["corner_contra", "gol_1_0", "damsgaard", "dibu", "2T", "verificado", "brentford", "chelsea"],
    pressure: false,
    source: "real",
    clipPath: "/clips/real/06_h2_corner_gol_1_0_60.mp4",
    actionOffsetSeconds: 12,
    sourceVideoTimecode: "16:24",
  }),
  ev({
    id: "clip-07-h2-manoamano-rebote-2-0-82",
    matchId: REAL_MATCH_ID,
    playerId: DIBU_ID,
    category: "arqueros",
    action: "atajada_mano_a_mano",
    title: "Mano a mano (82:03) y gol 2-0 en el rebote (82:04)",
    detail:
      "Mano a mano: Dibu sale de su arco ante el atacante de Brentford e interviene (~82:03). El rebote queda vivo y se convierte el 2-0 de inmediato (~82:04). Después se ve a Dibu con gesto de disgusto y el festejo de Schade y Thiago. El marcador en pantalla pasa a 2-0.",
    period: "2T",
    matchClock: "82:03",
    matchClockSeconds: 4923,
    videoSeekSeconds: 8.5,
    clipDurationSeconds: 16,
    tags: ["atajada", "mano_a_mano", "gol_2_0", "schade", "thiago", "dibu", "2T", "verificado", "brentford", "chelsea"],
    pressure: true,
    source: "real",
    clipPath: "/clips/real/07_h2_manoamano_rebote_2_0_82.mp4",
    actionOffsetSeconds: 8.5,
    sourceVideoTimecode: "38:38",
  }),
  ev({
    id: "clip-08-h2-corner-contra-87",
    matchId: REAL_MATCH_ID,
    playerId: DIBU_ID,
    category: "pelota_parada",
    action: "corner_contra_abierto",
    title: "Córner en contra de Carvalho (87:18)",
    detail:
      "Córner en contra. Fabio Carvalho (#14) espera y ejecuta desde la bandera (~87:08 en adelante). El centro llega al área (~87:18): hay disputa aérea con Dibu en el área y la pelota es despejada.",
    period: "2T",
    matchClock: "87:18",
    matchClockSeconds: 5238,
    videoSeekSeconds: 10,
    clipDurationSeconds: 16,
    tags: ["corner_contra", "carvalho", "dibu", "2T", "verificado", "brentford", "chelsea"],
    pressure: false,
    source: "real",
    clipPath: "/clips/real/08_h2_corner_contra_87.mp4",
    actionOffsetSeconds: 10,
    sourceVideoTimecode: "43:54",
  }),
  ev({
    id: "clip-09-h2-gol-3-0-94",
    matchId: REAL_MATCH_ID,
    playerId: DIBU_ID,
    category: "arqueros",
    action: "gol_recibido",
    title: "Gol 3-0 al 90+4' (93:55, +5 de añadido)",
    detail:
      "Gol 3-0 de Brentford en el área chica. El reloj marca 93:54/+5 cuando llega el remate cerca del área de Dibu; al 93:55 Dibu queda vencido junto a su palo. Coincide con el gol de añadido atribuido a Carvalho. El marcador en pantalla está 2-0 al momento del remate.",
    period: "2T",
    matchClock: "93:55",
    matchClockSeconds: 5635,
    videoSeekSeconds: 8.5,
    clipDurationSeconds: 16,
    tags: ["gol_3_0", "anadido", "carvalho", "dibu", "2T", "verificado", "brentford", "chelsea", "gol_recibido"],
    pressure: false,
    source: "real",
    clipPath: "/clips/real/09_h2_gol_3_0_94.mp4",
    actionOffsetSeconds: 8.5,
    sourceVideoTimecode: "50:30",
  }),
];

export const REAL_COUNTS = [
  {
    key: "atajadas_1t",
    label: "2 atajadas en el 1.º tiempo",
    hint: "Yarmoliuk 36:11 y Lewis-Potter 42:15",
    eventIds: ["clip-03-h1-atajada-yarmoliuk-36", "clip-04-h1-atajada-lewispotter-42"],
  },
  {
    key: "mano_a_mano",
    label: "1 mano a mano con rebote en el 2.º tiempo",
    hint: "Intervención al 82:03 y gol 2-0 al 82:04",
    eventIds: ["clip-07-h2-manoamano-rebote-2-0-82"],
  },
  {
    key: "distribucion",
    label: "1 distribución registrada",
    hint: "Salida con el balón en las manos al 57:51",
    eventIds: ["clip-05-h2-distribucion-58"],
  },
  {
    key: "corners",
    label: "4 córners defendidos",
    hint: "21:12, 22:24, córner del 1-0 (59:48) y 87:18",
    eventIds: [
      "clip-01-h1-corner-contra-21",
      "clip-02-h1-corner-contra-22",
      "clip-06-h2-corner-gol-1-0-60",
      "clip-08-h2-corner-contra-87",
    ],
  },
  {
    key: "goles",
    label: "3 goles recibidos",
    hint: "1-0 de córner, 2-0 en el rebote y 3-0 al 90+4'",
    eventIds: [
      "clip-06-h2-corner-gol-1-0-60",
      "clip-07-h2-manoamano-rebote-2-0-82",
      "clip-09-h2-gol-3-0-94",
    ],
  },
] as const;

export const REAL_NOTICE =
  "Conteos de 1 partido analizado (Brentford 3-0 Chelsea, 18 sep 2026, Premier League Fecha 5). No son promedios ni una ventana de 6 partidos.";
