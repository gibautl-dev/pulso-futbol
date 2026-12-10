import type { EventClip, Match, Player } from "@/lib/types";
import { DIBU_ID } from "./real-brentford-chelsea";

export const ARG_BENIN_MATCH_ID = "m-argentina-benin-2026-10-06";
export const ARG_SET_PIECE_ID = "team-arg-pelota-parada";

// Entidad de equipo para la pelota parada a favor de Argentina. No es un jugador:
// los ejecutantes (Messi, #8) quedan en el título, el detalle y las etiquetas de cada clip.
export const argSetPieceEntity: Player = {
  id: ARG_SET_PIECE_ID,
  shirtNumber: 10,
  displayName: "Argentina · pelota parada a favor",
  role: "equipo",
  positionLabel: "Pelota parada ofensiva",
  sampleClub: "Selección Argentina",
  squad: "Selección mayor",
  availability: "disponible",
  minutesLast6: 0,
  loadIndex: 0,
  loadLabel: "1 partido analizado",
  distanceKm: null,
  sprintsPerMatch: null,
  startsLast6: 0,
  initials: "AR",
  source: "real",
};

export const argBeninMatch: Match = {
  id: ARG_BENIN_MATCH_ID,
  label: "Argentina 3-0 Benín (6 oct 2026)",
  sequence: 8,
  videoPath: "/clips/real/arg-benin/05_h2_corner_gol_1_0_48.mp4",
  durationSeconds: 16,
  source: "real",
  notes:
    "Amistoso internacional en el Monumental (según la gráfica de la transmisión). 9 clips reales verificados en imagen: 1 de Dibu Martínez (#23) y 8 de pelota parada a favor (2 son repeticiones). Conteos de clips etiquetados en 1 partido; no son totales ni promedios.",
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

export const argBeninEvents: EventClip[] = [
  ev({
    id: "ab-01-h1-corner-corto-messi-02",
    matchId: ARG_BENIN_MATCH_ID,
    playerId: ARG_SET_PIECE_ID,
    category: "pelota_parada",
    action: "corner_favor_corto",
    title: "Córner a favor en corto de Messi (02:08)",
    detail:
      "Messi (#10) va a la bandera (~02:05) y el córner se juega en corto (~02:08): dos jugadores argentinos combinan cerca del banderín y la pelota sigue en juego por la banda. No hay centro directo al área en esta acción.",
    period: "1T",
    matchClock: "02:08",
    matchClockSeconds: 128,
    videoSeekSeconds: 8,
    clipDurationSeconds: 15,
    tags: ["corner_favor", "corto", "messi", "1T", "verificado", "argentina", "benin"],
    pressure: false,
    source: "real",
    clipPath: "/clips/real/arg-benin/01_h1_corner_corto_messi_02.mp4",
    actionOffsetSeconds: 8,
    sourceVideoTimecode: "06:05",
  }),
  ev({
    id: "ab-02-h1-corner-centro-03",
    matchId: ARG_BENIN_MATCH_ID,
    playerId: ARG_SET_PIECE_ID,
    category: "pelota_parada",
    action: "corner_favor_centro",
    title: "Córner a favor del #8, centro al área (03:07)",
    detail:
      "El #8 argentino (Enzo Fernández según la formación en pantalla) ejecuta el córner (~03:07). El centro cae en la zona poblada frente al arco (~03:08) y la defensa de Benín despeja (~03:10). No se confirma en imagen si cae al primer o al segundo palo.",
    period: "1T",
    matchClock: "03:07",
    matchClockSeconds: 187,
    videoSeekSeconds: 8,
    clipDurationSeconds: 15,
    tags: ["corner_favor", "centro", "enzo_fernandez", "#8", "1T", "verificado", "argentina", "benin"],
    pressure: false,
    source: "real",
    clipPath: "/clips/real/arg-benin/02_h1_corner_centro_03.mp4",
    actionOffsetSeconds: 8,
    sourceVideoTimecode: "07:04",
  }),
  ev({
    id: "ab-03-h1-tiro-libre-frontal-messi-26",
    matchId: ARG_BENIN_MATCH_ID,
    playerId: ARG_SET_PIECE_ID,
    category: "pelota_parada",
    action: "tiro_libre_frontal",
    title: "Tiro libre frontal a 29,4 m, Messi en la pelota (25:50)",
    detail:
      "Tiro libre frontal; la transmisión marca 29,4 m de distancia (~25:12). Messi se para frente a la pelota y la barrera; el remate sale al 25:50 (la toma abierta no deja ver el número del ejecutante) y el arquero de Benín (bordó) se arroja junto al palo. No termina en gol (sigue 0-0); el destino exacto del remate no se confirma en la toma abierta.",
    period: "1T",
    matchClock: "25:50",
    matchClockSeconds: 1550,
    videoSeekSeconds: 8,
    clipDurationSeconds: 15,
    tags: ["tiro_libre", "frontal", "messi", "29_4m", "1T", "verificado", "argentina", "benin"],
    pressure: false,
    source: "real",
    clipPath: "/clips/real/arg-benin/03_h1_tiro_libre_frontal_messi_26.mp4",
    actionOffsetSeconds: 8,
    sourceVideoTimecode: "29:47",
  }),
  ev({
    id: "ab-04-h1-dibu-salida-pies-44",
    matchId: ARG_BENIN_MATCH_ID,
    playerId: DIBU_ID,
    category: "arqueros",
    action: "salida_pies",
    title: "Dibu sale a los pies en el área (44:17)",
    detail:
      "Ataque de Benín por la derecha que entra al área argentina (44:10-44:13). Desde la cámara detrás del arco, en vivo (el reloj sigue corriendo), Dibu (#23, verde) sale de su arco y se tira al piso para cortar la jugada (44:16-44:17). Después aparece en primer plano con la pelota en las manos. No se confirma en imagen si hubo remate.",
    period: "1T",
    matchClock: "44:17",
    matchClockSeconds: 2657,
    videoSeekSeconds: 8,
    clipDurationSeconds: 14,
    tags: ["salida", "salida_a_los_pies", "juego_con_los_pies", "dibu", "#23", "1T", "verificado", "argentina", "benin"],
    pressure: true,
    source: "real",
    clipPath: "/clips/real/arg-benin/04_h1_dibu_salida_pies_44.mp4",
    actionOffsetSeconds: 8,
    sourceVideoTimecode: "48:13",
  }),
  ev({
    id: "ab-05-h2-corner-gol-1-0-48",
    matchId: ARG_BENIN_MATCH_ID,
    playerId: ARG_SET_PIECE_ID,
    category: "pelota_parada",
    action: "corner_favor_centro",
    title: "Córner de Messi y gol 1-0 (47:38)",
    detail:
      "Messi (#10) acomoda la pelota en el córner (~47:28). El centro llega al área (~47:35-47:37) y a las 47:38 se convierte el 1-0. El primero que sale a festejar es el #19 (Otamendi según la formación en pantalla); la autoría del gol no se confirma en esta toma. El marcador pasa a 1-0.",
    period: "2T",
    matchClock: "47:38",
    matchClockSeconds: 2858,
    videoSeekSeconds: 10,
    clipDurationSeconds: 16,
    tags: ["corner_favor", "gol_a_favor", "gol_1_0", "messi", "otamendi", "2T", "verificado", "argentina", "benin"],
    pressure: false,
    source: "real",
    clipPath: "/clips/real/arg-benin/05_h2_corner_gol_1_0_48.mp4",
    actionOffsetSeconds: 10,
    sourceVideoTimecode: "03:14",
  }),
  ev({
    id: "ab-06-h2-corner-gol-1-0-repeticion",
    matchId: ARG_BENIN_MATCH_ID,
    playerId: ARG_SET_PIECE_ID,
    category: "pelota_parada",
    action: "corner_favor_centro",
    title: "Repetición del 1-0 de córner: dos ángulos",
    detail:
      "Repetición de la transmisión del gol 1-0 (47:38). Primero, la toma lateral baja con la disputa en el área chica; después, la cámara detrás del arco, donde se ve el movimiento de la marca de Benín y el arquero. Sirve para revisar posiciones y bloqueos; no es una acción nueva.",
    period: "2T",
    matchClock: "47:38",
    matchClockSeconds: 2859,
    videoSeekSeconds: 7,
    clipDurationSeconds: 18,
    tags: ["corner_favor", "gol_a_favor", "gol_1_0", "repeticion", "2T", "verificado", "argentina", "benin"],
    pressure: false,
    source: "real",
    clipPath: "/clips/real/arg-benin/06_h2_corner_gol_1_0_repeticion.mp4",
    actionOffsetSeconds: 7,
    sourceVideoTimecode: "04:00",
  }),
  ev({
    id: "ab-07-h2-penal-gol-3-0-70",
    matchId: ARG_BENIN_MATCH_ID,
    playerId: ARG_SET_PIECE_ID,
    category: "pelota_parada",
    action: "penal",
    title: "Penal de Messi y gol 3-0 (70:21)",
    detail:
      "Penal a favor de Argentina a las 70:21. En la toma en vivo se ve la pelota en el punto penal, el arquero de Benín sobre la línea y el resto de los jugadores fuera del área. El remate termina en gol y el marcador pasa a 3-0 (el tablero todavía muestra 2-0 en el momento del remate). Messi festeja con sus compañeros. El ejecutante se confirma en la repetición (clip siguiente): Messi (#10). No se etiqueta la dirección del remate.",
    period: "2T",
    matchClock: "70:21",
    matchClockSeconds: 4221,
    videoSeekSeconds: 8.5,
    clipDurationSeconds: 16,
    tags: ["penal", "gol_a_favor", "gol_3_0", "messi", "2T", "verificado", "argentina", "benin"],
    pressure: false,
    source: "real",
    clipPath: "/clips/real/arg-benin/07_h2_penal_gol_3_0_70.mp4",
    actionOffsetSeconds: 8.5,
    sourceVideoTimecode: "25:56",
  }),
  ev({
    id: "ab-08-h2-penal-gol-3-0-repeticion",
    matchId: ARG_BENIN_MATCH_ID,
    playerId: ARG_SET_PIECE_ID,
    category: "pelota_parada",
    action: "penal",
    title: "Repetición del 3-0 de penal: tres ángulos",
    detail:
      "Repetición del penal del 3-0 (70:21) en tres ángulos: toma abierta del área, cámara detrás del arco y toma a ras del piso en la que se ve a Messi (#10) pegándole. En esas tomas se lee el #1 en la camiseta del arquero de Benín; no se etiqueta la dirección del remate. No es una acción nueva.",
    period: "2T",
    matchClock: "70:21",
    matchClockSeconds: 4222,
    videoSeekSeconds: 12,
    clipDurationSeconds: 22,
    tags: ["penal", "gol_a_favor", "gol_3_0", "repeticion", "messi", "2T", "verificado", "argentina", "benin"],
    pressure: false,
    source: "real",
    clipPath: "/clips/real/arg-benin/08_h2_penal_gol_3_0_repeticion.mp4",
    actionOffsetSeconds: 12,
    sourceVideoTimecode: "26:46",
  }),
  ev({
    id: "ab-09-h2-tiro-libre-frontal-messi-94",
    matchId: ARG_BENIN_MATCH_ID,
    playerId: ARG_SET_PIECE_ID,
    category: "pelota_parada",
    action: "tiro_libre_frontal",
    title: "Tiro libre frontal de Messi en el 90+4' (94:09)",
    detail:
      "Tiro libre frontal en el tiempo añadido (+3 en pantalla). Messi le pega a las 94:09; no termina en gol (sigue 3-0) y Messi reacciona tomándose la camiseta. La repetición siguiente muestra a Messi ejecutando y al arquero de Benín estirado en el piso.",
    period: "2T",
    matchClock: "94:09",
    matchClockSeconds: 5649,
    videoSeekSeconds: 8.5,
    clipDurationSeconds: 23,
    tags: ["tiro_libre", "frontal", "messi", "anadido", "2T", "verificado", "argentina", "benin"],
    pressure: false,
    source: "real",
    clipPath: "/clips/real/arg-benin/09_h2_tiro_libre_frontal_messi_94.mp4",
    actionOffsetSeconds: 8.5,
    sourceVideoTimecode: "49:44",
  }),
];

export const ARG_BENIN_DIBU_COUNTS = [
  {
    key: "ab_salida",
    label: "1 salida a los pies en el área",
    hint: "Argentina 3-0 Benín · 44:17 · sin remate confirmado",
    eventIds: ["ab-04-h1-dibu-salida-pies-44"],
  },
] as const;

export const ARG_BENIN_SET_PIECE_COUNTS = [
  {
    key: "ab_corners",
    label: "3 córners a favor con clip",
    hint: "02:08 en corto (Messi), 03:07 centro del #8 y 47:38 gol 1-0 (Messi)",
    eventIds: ["ab-01-h1-corner-corto-messi-02", "ab-02-h1-corner-centro-03", "ab-05-h2-corner-gol-1-0-48"],
  },
  {
    key: "ab_tiros_libres",
    label: "2 tiros libres a favor con clip",
    hint: "25:50 frontal y 94:09 frontal · Messi en la pelota en los dos",
    eventIds: [
      "ab-03-h1-tiro-libre-frontal-messi-26",
      "ab-09-h2-tiro-libre-frontal-messi-94",
    ],
  },
  {
    key: "ab_penal",
    label: "1 penal a favor con clip",
    hint: "70:21 · Messi ejecuta y gol 3-0",
    eventIds: ["ab-07-h2-penal-gol-3-0-70"],
  },
  {
    key: "ab_goles_pp",
    label: "2 goles de pelota parada",
    hint: "1-0 de córner (47:38) y 3-0 de penal (70:21) · el 2-0 fue en jugada",
    eventIds: ["ab-05-h2-corner-gol-1-0-48", "ab-07-h2-penal-gol-3-0-70"],
  },
  {
    key: "ab_repeticiones",
    label: "2 repeticiones con otros ángulos",
    hint: "No suman como acciones nuevas",
    eventIds: ["ab-06-h2-corner-gol-1-0-repeticion", "ab-08-h2-penal-gol-3-0-repeticion"],
  },
] as const;

export const ARG_BENIN_NOTICE =
  "Conteos de clips etiquetados en 1 partido (Argentina 3-0 Benín, 6 oct 2026, amistoso). No son totales del partido, promedios ni una ventana de 6 partidos.";
