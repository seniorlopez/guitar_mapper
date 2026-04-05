import React from 'react';
import { type Note, getNoteFromMidi, type NoteName } from '../core/notes';

interface PianoProps {
    activeNotes: Note[];
    onToggleNote: (note: Note) => void;
    startMidi?: number;
    endMidi?: number;
}

export const Piano: React.FC<PianoProps> = ({
    activeNotes,
    onToggleNote,
    startMidi = 40,
    endMidi = 88
}) => {
    const keys = [];
    for (let m = startMidi; m <= endMidi; m++) {
        keys.push(getNoteFromMidi(m));
    }

    const isBlack = (name: NoteName) => name.includes('#');

    return (
        <div style={{
            display: 'flex',
            position: 'relative',
            height: '100%',
            background: 'var(--bg-panel)',
            padding: '0 20px',
            alignItems: 'flex-start'
        }}>
            {keys.map((note) => {
                const black = isBlack(note.name);
                const isActive = activeNotes.some(n => n.midi === note.midi);

                if (black) {
                    return (
                        <div
                            key={note.midi}
                            onClick={() => onToggleNote(note)}
                            className="piano-key black"
                            style={{
                                width: '28px',
                                height: '60%',
                                background: isActive ? 'var(--primary)' : 'var(--text-main)',
                                color: isActive ? '#fff' : 'transparent',
                                border: '1px solid var(--text-main)',
                                borderTop: 'none',
                                borderRadius: '0 0 2px 2px',
                                marginLeft: '-14px',
                                marginRight: '-14px',
                                zIndex: 10,
                                cursor: 'pointer',
                                display: 'flex',
                                alignItems: 'flex-end',
                                justifyContent: 'center',
                                boxShadow: '2px 4px 0 rgba(0,0,0,0.3)',
                                position: 'relative'
                            }}
                        >
                            {isActive && <span style={{ fontSize: '9px', marginBottom: '4px', fontWeight: 'bold', fontFamily: 'Space Mono, monospace' }}>{note.name}</span>}
                        </div>
                    );
                } else {
                    return (
                        <div
                            key={note.midi}
                            onClick={() => onToggleNote(note)}
                            className="piano-key white"
                            style={{
                                width: '42px',
                                height: '100%',
                                background: isActive ? 'rgba(27, 58, 107, 0.12)' : '#ffffff',
                                color: isActive ? 'var(--primary)' : 'var(--text-main)',
                                border: '1px solid var(--text-main)',
                                borderTop: 'none',
                                borderRadius: '0 0 3px 3px',
                                zIndex: 1,
                                cursor: 'pointer',
                                display: 'flex',
                                alignItems: 'flex-end',
                                justifyContent: 'center',
                                fontSize: '11px',
                                fontFamily: 'Space Mono, monospace',
                                fontWeight: 'bold',
                                paddingBottom: '8px',
                                boxShadow: isActive ? 'inset 0 -4px 0 var(--primary)' : 'inset 0 -3px 0 var(--border-subtle)'
                            }}
                        >
                            {isActive ? note.name : ''}
                        </div>
                    );
                }
            })}
        </div>
    );
};
