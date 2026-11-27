#!/usr/bin/env python3
"""Generate fixture.json and short royalty-free (synthetic) MP4 clips."""
from __future__ import annotations

import json
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "src" / "data"
CLIPS = ROOT / "public" / "clips"
DATA.mkdir(parents=True, exist_ok=True)
CLIPS.mkdir(parents=True, exist_ok=True)

SEG = 5.0
SEGS = 8
DURATION = SEG * SEGS  # 40s

PLAYERS = [
    {
        "id": "gk-1",
        "shirtNumber": 1,
        "displayName": "Arquero #1",
        "role": "arquero",
        "positionLabel": "Arquero",
        "sampleClub": "Club de muestra",
        "squad": "Plantel mayor",
        "availability": "disponible",
        "minutesLast6": 540,
        "loadIndex": 1.05,
        "loadLabel": "moderada",
        "distanceKm": 0.9,
        "sprintsPerMatch": 4.0,
        "startsLast6": 6,
        "initials": "1",
    },
    {
        "id": "gk-12",
        "shirtNumber": 12,
        "displayName": "Arquero #12",
        "role": "arquero",
        "positionLabel": "Arquero",
        "sampleClub": "Club de muestra",
        "squad": "Plantel mayor",
        "availability": "disponible",
        "minutesLast6": 360,
        "loadIndex": 0.86,
        "loadLabel": "baja",
        "distanceKm": 0.8,
        "sprintsPerMatch": 3.0,
        "startsLast6": 4,
        "initials": "12",
    },
    {
        "id": "mid-8",
        "shirtNumber": 8,
        "displayName": "Volante #8",
        "role": "volante",
        "positionLabel": "Volante interno",
        "sampleClub": "Club de muestra",
        "squad": "Plantel mayor",
        "availability": "disponible",
        "minutesLast6": 540,
        "loadIndex": 1.1,
        "loadLabel": "moderada",
        "distanceKm": 10.8,
        "sprintsPerMatch": 24.0,
        "startsLast6": 6,
        "initials": "8",
    },
    {
        "id": "fwd-9",
        "shirtNumber": 9,
        "displayName": "Delantero #9",
        "role": "delantero",
        "positionLabel": "Delantero centro",
        "sampleClub": "Club de muestra",
        "squad": "Plantel mayor",
        "availability": "disponible",
        "minutesLast6": 415,
        "loadIndex": 1.0,
        "loadLabel": "moderada",
        "distanceKm": 9.4,
        "sprintsPerMatch": 18.0,
        "startsLast6": 5,
        "initials": "9",
    },
]

# (title, detail, category, action, player, period, clock, tags, pressure)
# 8 events per match, clocks increase within the match.
EVENTS_BY_MATCH: list[list[dict]] = [
    # Partido 1 — Arquero #1 titular
    [
        dict(title="Atajada en primer palo", detail="Cierre bajo, centro rasante desde la derecha.", category="arqueros", action="atajada_primer_palo", player="gk-1", period="1T", clock="08:12", tags=["primer palo", "centro"], pressure=False),
        dict(title="Marca en zona, primer palo", detail="Organización de la barrera zonal en córner en contra.", category="pelota_parada", action="marca_zona", player="gk-1", period="1T", clock="16:40", tags=["zona", "córner en contra", "primer palo"], pressure=True),
        dict(title="Córner en contra al primer palo", detail="Balón cerrado al primer palo; el arquero ataja en dos tiempos.", category="pelota_parada", action="corner_contra_primer_palo", player="gk-1", period="1T", clock="16:44", tags=["córner en contra", "cerrado", "primer palo"], pressure=True),
        dict(title="Distribución larga bajo presión", detail="Salida con el pie, presionado por el delantero rival.", category="arqueros", action="distribucion_presion", player="gk-1", period="1T", clock="28:41", tags=["juego con los pies", "bajo presión", "pase largo"], pressure=True),
        dict(title="Córner a favor, cerrado", detail="Ejecución cerrada desde la derecha; busca el área chica.", category="pelota_parada", action="corner_favor_cerrado", player="mid-8", period="2T", clock="51:20", tags=["córner a favor", "cerrado"], pressure=False),
        dict(title="Salida aérea y control", detail="Centro colgado; salida y control para iniciar el contragolpe.", category="arqueros", action="salida_aerea", player="gk-1", period="2T", clock="63:14", tags=["salida aérea", "centro", "bajo presión"], pressure=True),
        dict(title="Tiro libre lateral", detail="Balón abierto al segundo palo desde la banda.", category="pelota_parada", action="tiro_libre_lateral", player="mid-8", period="2T", clock="74:05", tags=["tiro libre", "lateral"], pressure=False),
        dict(title="Atajada en mano a mano", detail="1 vs 1 tras un desborde; achique y bloqueo con el cuerpo.", category="arqueros", action="atajada_mano_a_mano", player="gk-1", period="2T", clock="82:18", tags=["mano a mano", "achique"], pressure=True),
    ],
    # Partido 2
    [
        dict(title="Atajada a mano cambiada", detail="Remate cruzado; estirada a la mano menos hábil.", category="arqueros", action="atajada_mano_cambiada", player="gk-12", period="1T", clock="11:06", tags=["mano cambiada", "remate"], pressure=False),
        dict(title="Córner en contra, abierto", detail="Centro abierto al punto penal; puños a despejar.", category="pelota_parada", action="corner_contra_abierto", player="gk-12", period="1T", clock="22:33", tags=["córner en contra", "abierto"], pressure=True),
        dict(title="Distribución corta bajo presión", detail="Pase rasante al volante, con el rival encima.", category="arqueros", action="distribucion_presion", player="gk-12", period="1T", clock="31:50", tags=["juego con los pies", "bajo presión", "pase corto"], pressure=True),
        dict(title="Córner a favor, abierto", detail="Ejecución abierta al segundo palo.", category="pelota_parada", action="corner_favor_abierto", player="fwd-9", period="1T", clock="39:12", tags=["córner a favor", "abierto", "segundo palo"], pressure=False),
        dict(title="Salida con puños", detail="Centro desde la izquierda; salida agresiva con puños.", category="arqueros", action="salida_aerea", player="gk-12", period="2T", clock="51:02", tags=["salida aérea", "puños", "bajo presión"], pressure=True),
        dict(title="Penal atajado", detail="Lado bajo a su derecha; lee la carrera del ejecutante.", category="arqueros", action="penal", player="gk-12", period="2T", clock="67:20", tags=["penal", "atajada"], pressure=True),
        dict(title="Córner en contra, corto", detail="Jugada corta en la esquina; el arquero ajusta la marca.", category="pelota_parada", action="corner_contra_corto", player="gk-12", period="2T", clock="73:44", tags=["córner en contra", "corto"], pressure=False),
        dict(title="Atajada a mano cambiada", detail="Rebote en el área; estirada final a mano cambiada.", category="arqueros", action="atajada_mano_cambiada", player="gk-12", period="2T", clock="81:37", tags=["mano cambiada", "rebote"], pressure=True),
    ],
    # Partido 3
    [
        dict(title="Atajada en primer palo", detail="Cabezazo al primer palo en un centro lateral.", category="arqueros", action="atajada_primer_palo", player="gk-1", period="1T", clock="09:48", tags=["primer palo", "cabezazo"], pressure=True),
        dict(title="Córner a favor al primer palo", detail="Balón cerrado y rápido al primer palo.", category="pelota_parada", action="corner_favor_primer_palo", player="mid-8", period="1T", clock="18:22", tags=["córner a favor", "primer palo", "cerrado"], pressure=False),
        dict(title="Tiro libre frontal", detail="Barrera de cuatro; remate raspando el muro.", category="pelota_parada", action="tiro_libre_frontal", player="fwd-9", period="1T", clock="27:15", tags=["tiro libre", "frontal", "barrera"], pressure=False),
        dict(title="Centro cortado", detail="Salida aérea para cortar un centro al segundo palo.", category="arqueros", action="salida_aerea", player="gk-1", period="1T", clock="27:40", tags=["salida aérea", "centro", "segundo palo"], pressure=True),
        dict(title="Córner en contra al segundo palo", detail="Balón colgado atrás; despeje de puños en el segundo palo.", category="pelota_parada", action="corner_contra_segundo_palo", player="gk-1", period="2T", clock="58:11", tags=["córner en contra", "segundo palo"], pressure=True),
        dict(title="Atajada en mano a mano", detail="Cara a cara tras un pase en profundidad.", category="arqueros", action="atajada_mano_a_mano", player="gk-1", period="2T", clock="66:03", tags=["mano a mano"], pressure=True),
        dict(title="Distribución larga precisa", detail="Cambio de frente para iniciar la transición.", category="arqueros", action="distribucion_presion", player="gk-1", period="2T", clock="74:22", tags=["juego con los pies", "pase largo", "transición"], pressure=False),
        dict(title="Remate desde media distancia", detail="Cierre de la jugada de pelota parada, remate desviado.", category="pelota_parada", action="tiro_libre_frontal", player="fwd-9", period="2T", clock="84:30", tags=["tiro libre", "frontal", "remate"], pressure=False),
    ],
    # Partido 4 — mix, usado en el mockup
    [
        dict(title="Atajada en primer palo", detail="Centro rasante; bloqueo en el primer palo.", category="arqueros", action="atajada_primer_palo", player="gk-1", period="1T", clock="12:08", tags=["primer palo", "centro"], pressure=False),
        dict(title="Córner a favor, corto", detail="Jugada corta ensayada; devolución al ejecutante.", category="pelota_parada", action="corner_favor_corto", player="mid-8", period="1T", clock="21:55", tags=["córner a favor", "corto"], pressure=False),
        dict(title="Distribución larga precisa", detail="Salida limpia, busca al volante entre líneas.", category="arqueros", action="distribucion_presion", player="gk-1", period="1T", clock="28:41", tags=["juego con los pies", "pase largo"], pressure=False),
        dict(title="Córner en contra, cerrado", detail="Balón cerrado al primer palo; el arquero grita la zona.", category="pelota_parada", action="corner_contra_cerrado", player="gk-1", period="1T", clock="36:18", tags=["córner en contra", "cerrado", "primer palo", "pérdida de referencia"], pressure=True),
        dict(title="Salida aérea y control", detail="Centro desde la derecha, bajo presión; control y salida.", category="arqueros", action="salida_aerea", player="gk-1", period="2T", clock="63:14", tags=["salida aérea", "centro", "derecha", "bajo presión"], pressure=True),
        dict(title="Transición defensa-ataque", detail="El arquero suelta rápido al volante #8.", category="arqueros", action="distribucion_presion", player="mid-8", period="2T", clock="74:22", tags=["transición", "juego con los pies"], pressure=False),
        dict(title="Córner a favor al segundo palo", detail="Envío largo al segundo palo, cabezazo desviado.", category="pelota_parada", action="corner_favor_segundo_palo", player="fwd-9", period="2T", clock="79:50", tags=["córner a favor", "segundo palo"], pressure=False),
        dict(title="Atajada a mano cambiada", detail="Remate cruzado del Arquero #12 en el tramo final (muestra).", category="arqueros", action="atajada_mano_cambiada", player="gk-12", period="2T", clock="81:37", tags=["mano cambiada"], pressure=False),
    ],
    # Partido 5
    [
        dict(title="Penal atajado", detail="Arquero #1 adivina el lado izquierdo y desvía al córner.", category="arqueros", action="penal", player="gk-1", period="1T", clock="14:02", tags=["penal", "atajada"], pressure=True),
        dict(title="Córner en contra al primer palo", detail="Tras el penal; balón al primer palo, despeje incompleto.", category="pelota_parada", action="corner_contra_primer_palo", player="gk-1", period="1T", clock="14:20", tags=["córner en contra", "primer palo", "pérdida de referencia"], pressure=True),
        dict(title="Salida aérea bajo presión", detail="Segundo centro seguido; sale y queda corto el despeje.", category="arqueros", action="salida_aerea", player="gk-1", period="1T", clock="14:26", tags=["salida aérea", "bajo presión", "pérdida de referencia"], pressure=True),
        dict(title="Marca en zona, segundo palo", detail="Ajuste de marcas tras el rebote del córner.", category="pelota_parada", action="marca_zona", player="gk-1", period="1T", clock="14:30", tags=["zona", "segundo palo"], pressure=True),
        dict(title="Córner a favor, cerrado", detail="Nueva ejecución cerrada, busca el primer palo.", category="pelota_parada", action="corner_favor_cerrado", player="mid-8", period="2T", clock="55:41", tags=["córner a favor", "cerrado"], pressure=False),
        dict(title="Atajada en primer palo", detail="Tiro colocado al palo cercano, respuesta rápida.", category="arqueros", action="atajada_primer_palo", player="gk-1", period="2T", clock="69:08", tags=["primer palo"], pressure=False),
        dict(title="Tiro libre lateral", detail="Centro al corazón del área, despeje de puños.", category="pelota_parada", action="tiro_libre_lateral", player="gk-1", period="2T", clock="77:16", tags=["tiro libre", "lateral", "salida aérea"], pressure=True),
        dict(title="Atajada en mano a mano", detail="Último ataque rival; achique y tapada.", category="arqueros", action="atajada_mano_a_mano", player="gk-1", period="2T", clock="88:02", tags=["mano a mano"], pressure=True),
    ],
    # Partido 6
    [
        dict(title="Distribución larga precisa", detail="Arquero #12 cambia el juego con un pase de 50 m.", category="arqueros", action="distribucion_presion", player="gk-12", period="1T", clock="07:33", tags=["juego con los pies", "pase largo"], pressure=False),
        dict(title="Córner en contra, abierto", detail="Vuelo alto, ataja de puños el centro abierto.", category="pelota_parada", action="corner_contra_abierto", player="gk-12", period="1T", clock="19:47", tags=["córner en contra", "abierto"], pressure=True),
        dict(title="Salida aérea y pase rápido", detail="Atrapa y suelta en tres toques para la transición.", category="arqueros", action="salida_aerea", player="gk-12", period="1T", clock="27:18", tags=["salida aérea", "transición"], pressure=False),
        dict(title="Córner a favor, abierto", detail="Ejecución abierta, el delantero no llega.", category="pelota_parada", action="corner_favor_abierto", player="fwd-9", period="1T", clock="35:55", tags=["córner a favor", "abierto"], pressure=False),
        dict(title="Penal atajado", detail="Manos firmes, remate al medio; el Arquero #12 no se tira.", category="arqueros", action="penal", player="gk-12", period="2T", clock="61:09", tags=["penal", "atajada"], pressure=True),
        dict(title="Córner en contra al segundo palo", detail="Pérdida de referencia en el segundo palo.", category="pelota_parada", action="corner_contra_segundo_palo", player="gk-12", period="2T", clock="61:25", tags=["córner en contra", "segundo palo", "pérdida de referencia"], pressure=True),
        dict(title="Atajada en primer palo", detail="Rebote del córner, tapada en el palo cercano.", category="arqueros", action="atajada_primer_palo", player="gk-12", period="2T", clock="61:29", tags=["primer palo", "rebote"], pressure=True),
        dict(title="Distribución bajo presión", detail="Presionado en su área, encuentra al lateral libre.", category="arqueros", action="distribucion_presion", player="gk-12", period="2T", clock="86:05", tags=["juego con los pies", "bajo presión"], pressure=True),
    ],
]


def clock_to_sec(clock: str) -> int:
    m, s = clock.split(":")
    return int(m) * 60 + int(s)


def build_fixture() -> dict:
    matches = []
    events = []
    for i, evs in enumerate(EVENTS_BY_MATCH, start=1):
        mid = f"m-{i}"
        matches.append(
            {
                "id": mid,
                "label": f"Partido {i}",
                "sequence": i,
                "videoPath": f"/clips/partido-{i}.mp4",
                "durationSeconds": DURATION,
            }
        )
        for j, ev in enumerate(evs):
            eid = f"e-{i}-{j+1:02d}"
            events.append(
                {
                    "id": eid,
                    "matchId": mid,
                    "playerId": ev["player"],
                    "category": ev["category"],
                    "action": ev["action"],
                    "title": ev["title"],
                    "detail": ev["detail"],
                    "period": ev["period"],
                    "matchClock": ev["clock"],
                    "matchClockSeconds": clock_to_sec(ev["clock"]),
                    "videoSeekSeconds": round(j * SEG, 2),
                    "clipDurationSeconds": SEG,
                    "tags": ev["tags"],
                    "pressure": ev["pressure"],
                }
            )

    metrics = [
        {
            "key": "atajadas_pp",
            "label": "Atajadas por partido",
            "window": "últimos 6 partidos",
            "actionFilter": [
                "atajada_primer_palo",
                "atajada_mano_cambiada",
                "atajada_mano_a_mano",
            ],
            "values": {
                "gk-1": {"label": "3,4", "numeric": 3.4},
                "gk-12": {"label": "2,9", "numeric": 2.9},
            },
        },
        {
            "key": "salidas_aereas",
            "label": "Salidas aéreas efectivas",
            "window": "% sobre intentos",
            "actionFilter": "salida_aerea",
            "values": {
                "gk-1": {"label": "82%", "numeric": 82},
                "gk-12": {"label": "74%", "numeric": 74},
            },
        },
        {
            "key": "distribucion",
            "label": "Distribución larga precisa",
            "window": "% de pases largos",
            "actionFilter": "distribucion_presion",
            "values": {
                "gk-1": {"label": "61%", "numeric": 61},
                "gk-12": {"label": "68%", "numeric": 68},
            },
        },
        {
            "key": "mano_a_mano",
            "label": "Atajadas en mano a mano",
            "window": "total del período",
            "actionFilter": "atajada_mano_a_mano",
            "values": {
                "gk-1": {"label": "5", "numeric": 5},
                "gk-12": {"label": "3", "numeric": 3},
            },
        },
        {
            "key": "penales",
            "label": "Penales atajados",
            "window": "total del período",
            "actionFilter": "penal",
            "values": {
                "gk-1": {"label": "2", "numeric": 2},
                "gk-12": {"label": "1", "numeric": 1},
            },
        },
        {
            "key": "minutos",
            "label": "Minutos y carga reciente",
            "window": "minutos · carga",
            "actionFilter": None,
            "values": {
                "gk-1": {"label": "540'", "numeric": 540},
                "gk-12": {"label": "360'", "numeric": 360},
            },
        },
    ]

    environment = [
        {"playerId": "gk-1", "title": "3 partidos en 8 días con su club", "subtitle": "Calendario · densidad alta", "kind": "calendario"},
        {"playerId": "gk-1", "title": "Viaje corto, llega con 2 días de recuperación", "subtitle": "Agenda · ventana cómoda", "kind": "agenda"},
        {"playerId": "gk-1", "title": "Prensa local: atajó un penal el fin de semana", "subtitle": "Medios · tono positivo", "kind": "medios"},
        {"playerId": "gk-1", "title": "Sin molestias reportadas", "subtitle": "Parte médico del club · al día", "kind": "medico"},
        {"playerId": "gk-1", "title": "Próxima fecha FIFA en 12 días", "subtitle": "Agenda · ventana de convocatoria abierta", "kind": "agenda"},
        {"playerId": "gk-1", "title": "Titular en los 6 partidos de la muestra", "subtitle": "Club · rol estable", "kind": "club"},
        {"playerId": "gk-12", "title": "2 partidos en 10 días con su club", "subtitle": "Calendario · densidad media", "kind": "calendario"},
        {"playerId": "gk-12", "title": "Viaje largo 2 días antes de la fecha FIFA", "subtitle": "Agenda · llega con 1 día de recuperación", "kind": "agenda"},
        {"playerId": "gk-12", "title": "Prensa local: destacaron su juego con el pie", "subtitle": "Medios · tono positivo", "kind": "medios"},
        {"playerId": "gk-12", "title": "Sin molestias reportadas", "subtitle": "Parte médico del club · al día", "kind": "medico"},
        {"playerId": "gk-12", "title": "Próxima fecha FIFA en 12 días", "subtitle": "Agenda · ventana de convocatoria abierta", "kind": "agenda"},
        {"playerId": "gk-12", "title": "Alternó titularidad en 4 de 6 partidos", "subtitle": "Club · rol de rotación", "kind": "club"},
        {"playerId": "mid-8", "title": "3 partidos en 8 días con su club", "subtitle": "Calendario · densidad alta", "kind": "calendario"},
        {"playerId": "mid-8", "title": "Viaje largo 2 días antes de la fecha FIFA", "subtitle": "Agenda · llega con 1 día de recuperación", "kind": "agenda"},
        {"playerId": "mid-8", "title": "Prensa local: volvió a ser titular", "subtitle": "Medios · tono positivo", "kind": "medios"},
        {"playerId": "mid-8", "title": "Sin molestias reportadas", "subtitle": "Parte médico del club · al día", "kind": "medico"},
        {"playerId": "mid-8", "title": "Próxima fecha FIFA en 12 días", "subtitle": "Agenda · ventana de convocatoria abierta", "kind": "agenda"},
        {"playerId": "mid-8", "title": "Rol estable como volante interno", "subtitle": "Club · 6 de 6 partidos como titular", "kind": "club"},
    ]

    # minutes / load per player per match (generic but coherent)
    gk1_min = [90, 90, 90, 95, 100, 90]
    gk1_load = [0.92, 0.88, 0.98, 1.05, 1.12, 1.00]
    gk12_min = [0, 90, 0, 90, 90, 90]
    gk12_load = [0, 0.80, 0, 0.84, 0.90, 0.86]
    mid_min = [90, 75, 90, 95, 100, 90]
    mid_load = [0.95, 0.88, 1.02, 1.08, 1.14, 1.05]
    fwd_min = [70, 80, 85, 60, 70, 50]
    fwd_load = [0.90, 0.95, 1.00, 0.82, 0.88, 0.70]
    workload = []
    series = {
        "gk-1": (gk1_min, gk1_load),
        "gk-12": (gk12_min, gk12_load),
        "mid-8": (mid_min, mid_load),
        "fwd-9": (fwd_min, fwd_load),
    }
    for pid, (mins, loads) in series.items():
        for i, (mn, ld) in enumerate(zip(mins, loads), start=1):
            if mn <= 0:
                continue
            workload.append(
                {
                    "playerId": pid,
                    "matchId": f"m-{i}",
                    "minutes": mn,
                    "loadValue": ld,
                }
            )

    return {
        "generatedAt": "2026-11-27T14:16:00-03:00",
        "notice": "Prototipo ilustrativo · Datos de muestra · Jugadores genéricos",
        "players": PLAYERS,
        "matches": matches,
        "events": events,
        "metrics": metrics,
        "environment": environment,
        "workload": workload,
    }


def escape_drawtext(text: str) -> str:
    out = text.replace("\\", "\\\\")
    out = out.replace("%", "%%")
    out = out.replace(":", "\\:")
    out = out.replace("'", "\\'")
    out = out.replace(",", "\\,")
    out = out.replace("#", "\\#")
    out = out.replace("[", "\\[")
    out = out.replace("]", "\\]")
    return out


def generate_video(path: Path, match_label: str, events: list[dict]) -> None:
    # Pitch background + moving ball + per-segment labels.
    texts = []
    # banner
    texts.append(
        "drawtext=fontfile=/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf:"
        f"text='PULSO FÚTBOL  ·  ANÁLISIS DE VIDEO  ·  {escape_drawtext(match_label)}':"
        "fontcolor=0xC9C3FF:fontsize=22:x=40:y=24"
    )
    for j, ev in enumerate(events):
        t0 = j * SEG
        t1 = (j + 1) * SEG
        enable = f"enable='between(t,{t0},{t1})'"
        line = escape_drawtext(
            f'{ev["clock"]}  ·  {ev["period"]}  ·  '
            + next(p["displayName"] for p in PLAYERS if p["id"] == ev["player"])
        )
        title = escape_drawtext(ev["title"])
        texts.append(
            "drawtext=fontfile=/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf:"
            f"text='{line}':"
            f"fontcolor=0xC8FF3E:fontsize=28:x=40:y=620:{enable}"
        )
        texts.append(
            "drawtext=fontfile=/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf:"
            f"text='{title}':"
            f"fontcolor=white:fontsize=36:x=40:y=560:{enable}"
        )

    vf = ",".join(
        [
            # pitch rectangle
            "drawbox=x=80:y=70:w=1120:h=470:color=white@0.28:t=3",
            # halfway
            "drawbox=x=638:y=70:w=4:h=470:color=white@0.28:t=fill",
            # center circle (approx with box ring is hard; use drawgrid-like boxes)
            "drawbox=x=80:y=200:w=200:h=210:color=white@0.28:t=3",
            "drawbox=x=1000:y=200:w=200:h=210:color=white@0.28:t=3",
            "drawbox=x=80:y=250:w=90:h=110:color=white@0.28:t=3",
            "drawbox=x=1110:y=250:w=90:h=110:color=white@0.28:t=3",
            # moving lime marker (the "ball")
            "drawbox=x='iw/2+420*sin(2*PI*t/8)-18':y='230+140*cos(2*PI*t/10)-18':w=36:h=36:color=0xC8FF3E@0.95:t=fill",
            "drawbox=x='iw/2+420*sin(2*PI*t/8)-8':y='230+140*cos(2*PI*t/10)-8':w=16:h=16:color=0x0E0E12@0.85:t=fill",
            # lavender secondary marker
            "drawbox=x='iw/2+300*cos(2*PI*t/11)-14':y='260+120*sin(2*PI*t/9)-14':w=28:h=28:color=0x9E8CFF@0.9:t=fill",
            *texts,
        ]
    )

    cmd = [
        "ffmpeg",
        "-y",
        "-f",
        "lavfi",
        "-i",
        f"color=c=0x1E4429:s=1280x720:d={DURATION}:r=30",
        "-f",
        "lavfi",
        "-i",
        "anullsrc=channel_layout=stereo:sample_rate=44100",
        "-vf",
        vf,
        "-t",
        str(DURATION),
        "-c:v",
        "libx264",
        "-pix_fmt",
        "yuv420p",
        "-preset",
        "veryfast",
        "-crf",
        "28",
        "-c:a",
        "aac",
        "-b:a",
        "64k",
        "-shortest",
        "-movflags",
        "+faststart",
        str(path),
    ]
    print("encoding", path.name, file=sys.stderr)
    proc = subprocess.run(cmd, stdout=subprocess.DEVNULL, stderr=subprocess.PIPE)
    if proc.returncode != 0:
        err = proc.stderr.decode("utf-8", "replace")[-2000:]
        raise SystemExit(f"ffmpeg failed ({proc.returncode}):\n{err}")


def main() -> None:
    fixture = build_fixture()
    out_json = DATA / "fixture.json"
    out_json.write_text(json.dumps(fixture, ensure_ascii=False, indent=2) + "\n")
    print("wrote", out_json, "events", len(fixture["events"]))

    font = Path("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf")
    if not font.exists():
        # try alternatives
        alts = list(Path("/usr/share/fonts").rglob("DejaVuSans*.ttf")) + list(
            Path("/usr/share/fonts").rglob("LiberationSans-Bold.ttf")
        )
        if not alts:
            raise SystemExit("No TTF font found for ffmpeg drawtext")
        print("font missing, will fail; found", alts[:3])

    for i, evs in enumerate(EVENTS_BY_MATCH, start=1):
        generate_video(CLIPS / f"partido-{i}.mp4", f"PARTIDO {i}", evs)
        size = (CLIPS / f"partido-{i}.mp4").stat().st_size
        print(f"  partido-{i}.mp4 {size/1024:.0f} KB")


if __name__ == "__main__":
    main()
