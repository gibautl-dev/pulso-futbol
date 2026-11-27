# Pulso Fútbol (demo Fase 1)

Prototipo ilustrativo para el cuerpo técnico: foco en el entrenador de arqueros
y el encargado de pelota parada. Jugadores genéricos, datos de muestra, sin
nombres reales.

## Stack

Next.js 16.4.5, React 19, TypeScript, Tailwind 4. La capa de datos de esta demo
es un fixture rico y tipado. `schema.sql` deja el modelo listo para migrar a un
proyecto Supabase Postgres propio (no usar `pulso-demo`).

## Pantallas

| Ruta | Uso |
| --- | --- |
| `/` o `/clips` | Biblioteca de clips con filtros de arqueros y pelota parada |
| `/player?id=` | Reproductor HTML5 con timeline etiquetada y salto al segundo exacto |
| `/perfil?id=` | Ficha de jugador (carga, minutos, entorno) |
| `/comparador` | Arquero #1 vs Arquero #12, con acceso a los clips de cada métrica |
| `/ia` | Preguntale a Pulso Fútbol (motor sobre eventos; OpenAI opcional) |

## Desarrollo

```bash
npm ci
npm run dev
```

Opcional en `.env.local`: `OPENAI_API_KEY` para que el asistente redacte el
borrador pre-partido sobre los clips ya filtrados. Sin clave, el motor
determinístico devuelve las mismas jugadas y un borrador calculado.

## Despliegue

Render web service (plan Starter, región Virginia, mismo estándar que Pulso).
`render.yaml` documenta el servicio. No comparte base ni servicios con
`pulso-web` / `pulso-rss` / `pulso-demo`.
