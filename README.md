# Guitar Mapper

Herramienta web interactiva para visualizar escalas y acordes en el mástil de la guitarra o bajo. Seleccionas notas en el piano, detecta el acorde automáticamente y mapea la escala correspondiente directo en el fretboard.

**Live:** [guitarmap.latombola.fun](https://guitarmap.latombola.fun)

---

## Features

- **Detección de acordes** — Clickea notas en el piano y el app identifica el acorde (brute-force contra 30+ shapes)
- **Sugerencia de escala** — Estima automáticamente la tonalidad padre y sugiere la escala que encaja
- **Fretboard SVG interactivo** — Colores por rol de intervalo: root (rust), 3ra (navy), 5ta (verde), 7ma (dorado), escala hint (ghost)
- **Dos modos:**
  - **AUTO** — Elige raíz + calidad de acorde → escala se calcula sola
  - **MANUAL** — Toca notas en el piano → detección inteligente en tiempo real
- **Custom Tuning** — Ajusta el pitch de cada cuerda ±1 semitono
- **Soporte multi-instrumento** — Guitarra (6c), Bajo 4c, Bajo 5c, Custom
- **Transcripción audio → MIDI** — Powered by Spotify BasicPitch (ML en el browser)
- **13 tipos de escala** — Mayor, Menor, Modos griegos, Pentatónicas, Harmonic/Melodic Minor

## Getting Started

```bash
git clone https://github.com/seniorlopez/guitar_mapper.git
cd guitar_mapper
npm install
npm run dev        # localhost:5173
```

```bash
npm run build      # Bundle de producción en dist/
npm run lint       # ESLint check
```

## Stack

- **React 19** + **TypeScript** (strict mode)
- **Vite 7**
- **CSS puro** — design system propio, sin frameworks
- `@spotify/basic-pitch` — transcripción audio→MIDI via ML (CDN)
- `@tonejs/midi` — parser MIDI

## Design system

Sigue el sistema visual de [latombola.fun](https://latombola.fun) — neo-brutalista / periódico retro:
- Paleta paper/ink: `#f0e8d5`, `#1a1a18`, `#1b3a6b`, `#8b3a1e`, `#1e5728`, `#c77a2e`
- Tipografía: **Bebas Neue** (headers) + **Space Mono** (body)
- Bordes ink `2–3px solid`, `border-radius: 0`, offset shadows

## Deploy

```bash
npm run build
scp -r dist/. ubuntu@<vps>:/var/www/guitarmap/
```

---

Built by [Senior Lopez](https://latombola.fun) — Stockholm / CDMX

---

## Changelog

### v1.0.0 — 2026-04-05
- Retheme completo al design system de latombola.fun (paper/ink, Bebas Neue, Space Mono, grain overlay)
- Deploy a `guitarmap.latombola.fun` — container Docker en VPS Infomaniak
- Link directo al repositorio en la UI
- RC pass: eliminados todos los `console.log/warn` de producción
- `NoteEvent` interface (reemplaza `any[]` en audioToMidi.ts)
- Versión 0.0.0 → 1.0.0

### v0.4.0 — 2026-02-05
- UI Overhaul "Domotic Edition" — tema dark Slate/Cyan, sistema de CSS variables
- Custom Tuning: ajuste ±1 semitono por cuerda
- Modos Manual y Auto claramente separados
- Fix: orden de cuerdas en custom tuning (high→low en UI, low→high en array)

### v0.3.0
- Scale Mismatch Warning: aviso visual cuando las notas activas no encajan en la escala seleccionada

### v0.2.0
- Reactive Fretboard — redibuja en tiempo real
- Smart Analysis: estimación de tonalidad padre (`estimateParentKey`)
- Soporte escalas pentatónicas (Mayor y Menor)
- Modos Manual/Auto (primera versión)

### v0.1.0
- Transcripción Audio → MIDI con `@spotify/basic-pitch`

### v0.0.1
- Fretboard SVG interactivo
- Piano clickeable (MIDI 40–88)
- Detección de acordes (`detectChord`)
- Generación de escalas (`generateScale`) — 13 tipos
