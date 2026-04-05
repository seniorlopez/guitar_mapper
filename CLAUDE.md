# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
npm run dev       # Start Vite dev server (localhost:5173)
npm run build     # Type-check + production bundle (tsc -b && vite build)
npm run lint      # ESLint check (no auto-fix)
npm run preview   # Preview production build locally
```

There is no test suite — `scripts/test_midi.ts` is a standalone dev utility for inspecting MIDI files via the Tone.js parser.

## Deploy

The app is hosted at `guitarmap.latombola.fun` on a VPS (ubuntu@83.228.222.143). Files are served by an nginx:alpine Docker container on port 8091, managed via `~/latombola/docker-compose.yml`.

```bash
npm run build
scp -r /e/repos/guitar_mapper/dist/. ubuntu@83.228.222.143:/var/www/guitarmap/
```

No container restart needed after deploy — nginx serves static files directly from the volume.

The main site (`latombola.fun`) project card links to `https://guitarmap.latombola.fun`. To update the main site: edit `E:\Xibalba\core\projects\latombola-site\index.html` and `scp` it to `/var/www/latombola/index.html`.

## Architecture

Guitar Mapper is a React/TypeScript/Vite web app for visualizing scales and chords on a guitar/bass fretboard. It has two modes:

- **AUTO mode**: User picks a chord (root + quality) → app calculates matching scales via `estimateParentKey()`
- **MANUAL mode**: User clicks piano keys → app detects the chord via `detectChord()` → suggests scales

### Module layout

```
src/
├── App.tsx              # All state lives here (React hooks, no external store)
├── components/
│   ├── Fretboard.tsx    # SVG fretboard — colors notes by active/scale/interval role
│   ├── Piano.tsx        # 49-key clickable keyboard (MIDI 40–88), note toggle input
│   └── ChordBuilder.tsx # AUTO mode UI: root + quality selectors, scale context
└── core/                # Pure TS, no browser dependencies
    ├── notes.ts         # MIDI ↔ note name conversion, interval math
    ├── chords.ts        # 30+ CHORD_SHAPES dict, detectChord(), getChordNotes()
    ├── scales.ts        # 13 scale types, SCALE_INTERVALS, generateScale()
    ├── guitar.ts        # Instrument tunings, generateFretboard() → 2D grid
    ├── analyzer.ts      # estimateParentKey() — infers parent major key from chord quality
    └── audioToMidi.ts   # Spotify BasicPitch ML pipeline: audio → normalize → resample → MIDI
```

### Instrument types

`guitar.ts` exports `InstrumentType`: `'GUITAR' | 'BASS_4' | 'BASS_5' | 'CUSTOM'`. When `instrument === 'CUSTOM'`, `App.tsx` maintains a `customTuning: number[]` state (MIDI root notes per string, displayed high-to-low in the UI but stored low-to-high). The per-string ±1 semitone controls in the UI write directly into this array; `Fretboard` receives it in place of the preset tuning.

### Key data flows

**Chord detection (MANUAL):** Piano clicks → active note set → `detectChord()` brute-forces all roots against `CHORD_SHAPES` intervals → best match returned as `{ root, quality }`.

**Scale suggestion:** Detected chord → `estimateParentKey()` maps chord quality to a diatonic degree offset → returns a parent major key → scale notes generated via `generateScale()`.

**Fretboard rendering:** Tuning array → `generateFretboard()` → 2D `FretboardPosition[][]` → Fretboard component colors each dot: active (navy blue), scale hint (muted ghost), root (rust), 3rd (navy), 5th (forest green), 7th (warm gold).

### Design system

Matches the **latombola.fun** neo-brutalist / retro-newspaper aesthetic. Defined entirely in `src/index.css` via CSS custom properties.

**Palette:**
| Variable | Value | Semantic use |
|---|---|---|
| `--bg-main` | `#f0e8d5` | Paper — main background |
| `--bg-panel` | `#e4d9c3` | Paper 2 — sidebar, piano footer |
| `--bg-card` | `#ffffff` | White — card interiors |
| `--bg-input` | `#f8f3e8` | Light paper — select/input fields |
| `--primary` | `#1b3a6b` | Navy blue — active notes, 3rd, CTAs |
| `--risk` | `#8b3a1e` | Rust — root note, danger states |
| `--warning` | `#1e5728` | Forest green — 5th interval |
| `--success` | `#c77a2e` | Warm gold — 7th interval |
| `--text-main` | `#1a1a18` | Ink — all text, borders |
| `--text-muted` | `#5c5a54` | Muted ink — labels, hints |
| `--border-subtle` | `#c8bfa8` | Warm tan — internal dividers |

**Typography:**
- `Bebas Neue` (Google Fonts) — headings, labels (`.label-sm`), buttons
- `Space Mono` (Google Fonts) — body text, note names, selects

**Component rules:**
- Buttons: `2px solid var(--text-main)`, `border-radius: 0`, hover → fills ink + `4px 4px 0` offset shadow
- Cards: `2px solid var(--text-main)`, `border-radius: 0`, white bg
- Sidebar panel: `3px solid var(--text-main)` right border
- No `border-radius` anywhere — zero is the rule
- Grain canvas overlay: animated noise at `opacity: 0.035`, injected by `App.tsx` via `useEffect`

## Known issues

Two pre-existing ESLint errors (`react-hooks/set-state-in-effect`) in `App.tsx` — the `useEffect` hooks that call `setDetectedChord` and `setTargetScale` directly. These are intentional patterns in this codebase and fixing them would require significant logic refactoring. Build and TypeScript compilation are clean.

## Notes

- `audioToMidi.ts` loads the BasicPitch ML model from the unpkg CDN — expect latency on first audio transcription. The model URL is hardcoded at version `@1.0.1`.
- Chord detection only handles 3–4 note inputs; >4 active notes produce no analysis.
- TypeScript strict mode is on (`noUnusedLocals`, `noUnusedParameters`).
