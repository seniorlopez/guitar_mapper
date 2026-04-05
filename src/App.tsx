import { useState, useEffect, useMemo } from 'react';
import { type Note, transpose, type NoteName, getNoteFromMidi } from './core/notes';
import { generateScale, type Scale, type ScaleType } from './core/scales';
import { detectChord, type ChordResult } from './core/chords';
import { estimateParentKey } from './core/analyzer';
import { Fretboard } from './components/Fretboard';
import { type InstrumentType, INSTRUMENT_TUNINGS } from './core/guitar';
import { Piano } from './components/Piano';
import { ChordBuilder } from './components/ChordBuilder';

type AppMode = 'MANUAL' | 'AUTO';

function App() {
  const [appMode, setAppMode] = useState<AppMode>('AUTO');
  const [instrument, setInstrument] = useState<InstrumentType>('GUITAR');
  // Custom Tuning State (initialized to Guitar Standard)
  const [customTuning, setCustomTuning] = useState<number[]>([...INSTRUMENT_TUNINGS['GUITAR']]);

  const [activeNotes, setActiveNotes] = useState<Note[]>([]);
  const [detectedChord, setDetectedChord] = useState<ChordResult | null>(null);
  const [targetScale, setTargetScale] = useState<Scale | undefined>();

  // Manual Mode Scale Selection
  const [manualScaleType, setManualScaleType] = useState<ScaleType>('Major');
  const [manualRoot, setManualRoot] = useState<NoteName>('C');

  // Auto Mode (Builder) State
  const [selectedScaleType, setSelectedScaleType] = useState<ScaleType>('Major');

  const [fretCount, setFretCount] = useState<number>(24);
  const [zoom, setZoom] = useState<number>(100);

  // Track builder state to make smart decisions
  const [builderRoot, setBuilderRoot] = useState<NoteName | null>(null);
  const [builderQuality, setBuilderQuality] = useState<string | null>(null);

  // Grain canvas texture overlay (matches latombola.fun aesthetic)
  useEffect(() => {
    const canvas = document.createElement('canvas');
    canvas.id = 'grain';
    canvas.style.cssText = 'position:fixed;top:0;left:0;width:100%;height:100%;pointer-events:none;z-index:9999;opacity:0.035;';
    document.body.appendChild(canvas);
    const ctx = canvas.getContext('2d')!;

    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };

    let rafId: number;
    const loop = () => {
      const imageData = ctx.createImageData(canvas.width, canvas.height);
      const data = imageData.data;
      for (let i = 0; i < data.length; i += 4) {
        const v = Math.random() * 255;
        data[i] = data[i + 1] = data[i + 2] = v;
        data[i + 3] = 255;
      }
      ctx.putImageData(imageData, 0, 0);
      rafId = requestAnimationFrame(loop);
    };

    resize();
    loop();
    window.addEventListener('resize', resize);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      canvas.remove();
    };
  }, []);

  // --- LOGIC ---

  // 1. Detect Chord (Runs always when activeNotes change)
  useEffect(() => {
    if (activeNotes.length > 0) {
      const chord = detectChord(activeNotes);
      setDetectedChord(chord);
    } else {
      setDetectedChord(null);
    }
  }, [activeNotes]);

  // Check for Scale Mismatch (Manual Mode)
  const isScaleMismatch = useMemo(() => {
    if (appMode !== 'MANUAL' || !targetScale || activeNotes.length === 0) return false;

    const scaleNoteSet = new Set(targetScale.notes);
    return activeNotes.some(n => !scaleNoteSet.has(n.name));
  }, [appMode, targetScale, activeNotes]);

  // 2. SMART MANUAL MODE ANALYZER
  useEffect(() => {
    if (appMode !== 'MANUAL') return;

    const noteCount = activeNotes.length;

    if (noteCount === 0 || noteCount <= 2) {
      setTargetScale(generateScale(manualRoot, manualScaleType));
    }
    else if (noteCount >= 3 && noteCount <= 4) {
      const chord = detectChord(activeNotes);
      if (chord) {
        const estimatedParentRoot = estimateParentKey(chord);
        let scaleRoot = estimatedParentRoot;

        const isMinorFlavor = manualScaleType.includes('Minor') || manualScaleType === 'Locrian' || manualScaleType === 'Dorian' || manualScaleType === 'Phrygian';

        if (isMinorFlavor) {
          scaleRoot = transpose(estimatedParentRoot, -3);
        }

        setTargetScale(generateScale(scaleRoot, manualScaleType));
      } else {
        setTargetScale(generateScale(manualRoot, manualScaleType));
      }
    }
    else {
      // 5+ Notes — too many for analysis
      setTargetScale(undefined);
    }

  }, [activeNotes, appMode, manualRoot, manualScaleType]);


  // 3. AUTO MODE LOGIC
  const getAutoModeSmartRoot = (root: NoteName, quality: string, scaleType: ScaleType): NoteName => {
    const isMajorQuality = quality === 'Major' || quality === 'Maj7' || quality === 'Dom7' || quality === 'Aug' || quality === 'Sus2' || quality === 'Sus4' || quality === '6' || quality === 'Maj9' || quality === '9' || quality === 'add9';

    if (scaleType === 'Minor Pentatonic' && isMajorQuality) {
      return transpose(root, -3);
    }
    return root;
  };

  const handleBuilderUpdate = (notes: Note[], root: NoteName, quality: string) => {
    setActiveNotes(notes);
    setBuilderRoot(root);
    setBuilderQuality(quality);

    const smartRoot = getAutoModeSmartRoot(root, quality, selectedScaleType);
    setTargetScale(generateScale(smartRoot, selectedScaleType));
  };

  const handleAutoScaleSelect = (type: ScaleType) => {
    setSelectedScaleType(type);
    if (builderRoot && builderQuality) {
      const smartRoot = getAutoModeSmartRoot(builderRoot, builderQuality, type);
      setTargetScale(generateScale(smartRoot, type));
    }
  };

  const toggleNote = (note: Note) => {
    setActiveNotes(prev => {
      const exists = prev.find(n => n.midi === note.midi);
      if (exists) return prev.filter(n => n.midi !== note.midi);
      return [...prev, note].sort((a, b) => a.midi - b.midi);
    });
  };

  const DIATONIC_SCALES: ScaleType[] = [
    'Major', 'Minor', 'Harmonic Minor', 'Melodic Minor',
    'Ionian', 'Dorian', 'Phrygian', 'Lydian', 'Mixolydian', 'Aeolian', 'Locrian'
  ];

  // --- RENDER HELPERS ---
  const renderSidebar = () => (
    <div className="panel" style={{
      width: '320px',
      display: 'flex',
      flexDirection: 'column',
      padding: '24px',
      gap: '32px',
      overflowY: 'auto',
      zIndex: 10
    }}>
      {/* BRAND / TITLE */}
      <div className="fade-in">
        <h2 style={{ margin: 0, fontSize: '2rem', fontFamily: 'Bebas Neue, sans-serif', letterSpacing: '0.05em', color: 'var(--text-main)' }}>Guitar Mapper</h2>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginTop: '6px' }}>
          <span style={{ height: '6px', width: '6px', background: 'var(--primary)' }}></span>
          <p style={{ margin: 0, color: 'var(--text-muted)', fontSize: '0.75rem', fontFamily: 'Space Mono, monospace' }}>latombola.fun</p>
        </div>
      </div>

      {/* MODE SELECTION */}
      <div className="input-group fade-in" style={{ animationDelay: '0.1s' }}>
        <label className="label-sm">Application Mode</label>
        <div style={{ display: 'flex', gap: '4px' }}>
          <button
            onClick={() => setAppMode('MANUAL')}
            className={`btn ${appMode === 'MANUAL' ? 'btn-primary' : ''}`}
            style={{ flex: 1 }}
          >
            Manual
          </button>
          <button
            onClick={() => setAppMode('AUTO')}
            className={`btn ${appMode === 'AUTO' ? 'btn-primary' : ''}`}
            style={{ flex: 1 }}
          >
            Auto
          </button>
        </div>
        <p style={{ margin: '4px 0 0 0', color: 'var(--text-muted)', fontSize: '0.75rem', lineHeight: '1.4' }}>
          {appMode === 'AUTO' ? 'Select a chord below to find matching scales.' : 'Play notes to detect scale or select manually.'}
        </p>
      </div>

      {/* INSTRUMENT SETTINGS */}
      <div className="input-group fade-in" style={{ animationDelay: '0.2s' }}>
        <label className="label-sm">Instrument</label>
        <select
          value={instrument}
          onChange={(e) => setInstrument(e.target.value as InstrumentType)}
          className="select-control"
          style={{ width: '100%' }}
        >
          <option value="GUITAR">Guitar (6 Str)</option>
          <option value="BASS_4">Bass (4 Str)</option>
          <option value="BASS_5">Bass (5 Str)</option>
          <option value="CUSTOM">Custom / Manual</option>
        </select>

        {/* CUSTOM TUNING EDITOR */}
        {instrument === 'CUSTOM' && (
          <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginTop: '8px' }}>
            <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontFamily: 'Bebas Neue, sans-serif', letterSpacing: '0.1em' }}>Adjust Pitches (Low to High)</span>
            {customTuning
              .map((pitch, i) => ({ pitch, index: i }))
              .reverse()
              .map(({ pitch, index }) => {
                const note = getNoteFromMidi(pitch);
                const stringNum = customTuning.length - index;

                return (
                  <div key={index} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: 'var(--bg-panel)', padding: '6px 10px', border: '1px solid var(--border-subtle)' }}>
                    <span style={{ fontSize: '0.8rem', color: 'var(--primary)', fontFamily: 'Bebas Neue, sans-serif', letterSpacing: '0.05em' }}>Str {stringNum}</span>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <button
                        onClick={() => { const newT = [...customTuning]; newT[index] -= 1; setCustomTuning(newT); }}
                        className="btn-secondary"
                        style={{ padding: '2px 8px', height: '28px', display: 'flex', alignItems: 'center' }}
                      >-</button>

                      <span style={{ fontSize: '0.9rem', fontWeight: 700, color: 'var(--risk)', width: '24px', textAlign: 'center', fontFamily: 'Space Mono, monospace' }}>
                        {note.name}
                      </span>

                      <button
                        onClick={() => { const newT = [...customTuning]; newT[index] += 1; setCustomTuning(newT); }}
                        className="btn-secondary"
                        style={{ padding: '2px 8px', height: '28px', display: 'flex', alignItems: 'center' }}
                      >+</button>
                    </div>
                  </div>
                );
              })}
          </div>
        )}
      </div>

      {/* CONTEXTUAL CONTROLS */}
      <div className="input-group fade-in" style={{ animationDelay: '0.3s' }}>
        <label className="label-sm">
          {appMode === 'AUTO' ? 'Chord Analysis' : 'Manual Selection'}
        </label>

        {appMode === 'AUTO' ? (
          <ChordBuilder
            onChordBuilt={handleBuilderUpdate}
            onScaleSelect={handleAutoScaleSelect}
          />
        ) : (
          <div className="card">
            <div style={{ display: 'flex', gap: '8px', marginBottom: '8px' }}>
              <select
                value={manualRoot}
                onChange={(e) => setManualRoot(e.target.value as NoteName)}
                className="select-control"
                style={{ flex: 1 }}
              >
                {['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'].map(n => <option key={n} value={n}>{n}</option>)}
              </select>

              <select
                value={manualScaleType}
                onChange={(e) => setManualScaleType(e.target.value as ScaleType)}
                className="select-control"
                style={{ flex: 2 }}
              >
                <optgroup label="Common">
                  <option value="Major">Major</option>
                  <option value="Minor">Minor</option>
                </optgroup>
                <optgroup label="Pentatonic">
                  <option value="Major Pentatonic">Major Pentatonic</option>
                  <option value="Minor Pentatonic">Minor Pentatonic</option>
                </optgroup>
                <optgroup label="Modes">
                  {DIATONIC_SCALES.filter(s => s !== 'Major' && s !== 'Minor').map(t => <option key={t} value={t}>{t}</option>)}
                </optgroup>
              </select>
            </div>
            <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontStyle: 'italic', textAlign: 'center' }}>
              Or play 3-4 notes to detect scale.
            </div>
          </div>
        )}
      </div>

      {/* GITHUB LINK */}
      <div style={{ marginTop: 'auto', paddingTop: '8px', borderTop: '1px solid var(--border-subtle)' }}>
        <a
          href="https://github.com/seniorlopez/guitar_mapper"
          target="_blank"
          rel="noopener noreferrer"
          style={{
            display: 'flex', alignItems: 'center', gap: '8px',
            color: 'var(--text-muted)', textDecoration: 'none',
            fontSize: '0.75rem', fontFamily: 'Bebas Neue, sans-serif',
            letterSpacing: '0.1em', transition: 'color 0.15s'
          }}
          onMouseEnter={e => (e.currentTarget.style.color = 'var(--primary)')}
          onMouseLeave={e => (e.currentTarget.style.color = 'var(--text-muted)')}
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
            <path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0 0 24 12c0-6.63-5.37-12-12-12z"/>
          </svg>
          VER EN GITHUB
        </a>
      </div>

      {/* VIEW SETTINGS */}
      <div className="input-group">
        <label className="label-sm">Settings</label>
        <div style={{ display: 'flex', gap: '10px' }}>
          <div style={{ flex: 1 }}>
            <label style={{ display: 'block', fontSize: '0.7rem', color: 'var(--text-muted)', marginBottom: '4px', fontFamily: 'Bebas Neue, sans-serif', letterSpacing: '0.1em' }}>Frets</label>
            <select
              value={fretCount}
              onChange={(e) => setFretCount(Number(e.target.value))}
              className="select-control"
              style={{ width: '100%', padding: '8px' }}
            >
              {[12, 15, 18, 21, 22, 24].map(n => <option key={n} value={n}>{n}</option>)}
            </select>
          </div>
          <div style={{ flex: 1 }}>
            <label style={{ display: 'block', fontSize: '0.7rem', color: 'var(--text-muted)', marginBottom: '4px', fontFamily: 'Bebas Neue, sans-serif', letterSpacing: '0.1em' }}>Zoom {zoom}%</label>
            <input
              type="range"
              min="50"
              max="150"
              step="10"
              value={zoom}
              onChange={(e) => setZoom(Number(e.target.value))}
              style={{ width: '100%', marginTop: '6px' }}
            />
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <div style={{ height: '100vh', display: 'flex', background: 'var(--bg-main)', color: 'var(--text-main)', overflow: 'hidden' }}>

      {/* LEFT SIDEBAR */}
      {renderSidebar()}

      {/* MAIN CONTENT AREA */}
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', height: '100vh', overflow: 'hidden', position: 'relative' }}>

        {/* HEADER */}
        <div style={{
          height: '80px',
          borderBottom: '3px solid var(--text-main)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '0 40px',
          background: 'rgba(240, 232, 213, 0.97)',
          backdropFilter: 'blur(3px)',
          zIndex: 5
        }}>
          <h1 className="glow-text" style={{ fontSize: '2.5rem', margin: 0, color: detectedChord ? 'var(--text-main)' : 'var(--text-muted)' }}>
            {detectedChord ? detectedChord.name : 'Play Chords...'}
          </h1>

          <div style={{ display: 'flex', alignItems: 'center', gap: '20px' }}>
            {/* Note Count Warning for Manual Mode */}
            {appMode === 'MANUAL' && activeNotes.length > 4 && (
              <div style={{
                padding: '6px 12px',
                background: 'rgba(139, 58, 30, 0.08)',
                color: 'var(--risk)',
                border: '2px solid var(--risk)',
                fontSize: '0.75rem',
                fontFamily: 'Bebas Neue, sans-serif',
                letterSpacing: '0.1em'
              }}>
                MAX 4 NOTES
              </div>
            )}

            {isScaleMismatch && (
              <div style={{
                display: 'inline-flex', alignItems: 'center', gap: '8px',
                color: 'var(--warning)',
                fontFamily: 'Bebas Neue, sans-serif',
                fontSize: '0.95rem',
                letterSpacing: '0.08em',
                background: 'rgba(30, 87, 40, 0.08)',
                padding: '6px 12px',
                border: '2px solid var(--warning)'
              }}>
                <span>&#9888;</span>
                <span>Notes outside scale</span>
              </div>
            )}
          </div>
        </div>

        {/* FRETBOARD AREA */}
        <div style={{
          flex: 1,
          display: 'flex',
          justifyContent: 'center',
          alignItems: 'center',
          overflow: 'hidden',
          paddingBottom: '140px',
          background: 'var(--bg-main)'
        }}>
          <div style={{ width: '100%', padding: '0 40px', overflowX: 'auto', display: 'flex', justifyContent: 'center' }}>
            <Fretboard
              tuning={instrument === 'CUSTOM' ? customTuning : INSTRUMENT_TUNINGS[instrument]}
              scale={targetScale}
              activeNotes={activeNotes}
              root={activeNotes.length > 0 ? activeNotes[0] : undefined}
              fretCount={fretCount}
              zoom={zoom / 100}
            />
          </div>
        </div>

        {/* PIANO FOOTER */}
        <div style={{
          height: '140px',
          background: 'var(--bg-panel)',
          borderTop: '3px solid var(--text-main)',
          display: 'flex',
          justifyContent: 'center',
          zIndex: 10
        }}>
          <Piano activeNotes={activeNotes} onToggleNote={toggleNote} />
        </div>

      </div>
    </div>
  );
}

export default App;
