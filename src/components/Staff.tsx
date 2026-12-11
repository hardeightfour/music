import { GLYPHS } from '../music/glyphs';
import { type Clef, ledgerLines } from '../music/notes';

// Geometry in SVG units: one staff space = 10, so one step (line→space) = 5.
const SPACE = 10;
const STEP = SPACE / 2;
const GLYPH_SCALE = SPACE / 360;
const NOTE_W = GLYPHS.noteheadWhole.width * GLYPH_SCALE;
const LEDGER_EXTRA = 4;
const CLEF_W = 34;

export interface StaffNote {
  position: number;
  colour?: string;
  ghost?: boolean;
  label?: string;
  labelColour?: string;
  onClick?: () => void;
  ariaLabel?: string;
}

interface Props {
  clef: Clef;
  notes: StaffNote[];
  /** Horizontal distance between notes. */
  noteSpacing?: number;
  className?: string;
  title?: string;
}

const y = (position: number) => -position * STEP;

export function Staff({ clef, notes, noteSpacing = 26, className, title }: Props) {
  const positions = notes.map((n) => n.position);
  const hasLabels = notes.some((n) => n.label);
  const maxPos = Math.max(12, ...positions.map((p) => p + 3));
  const minPos = Math.min(-4, ...positions.map((p) => p - 3));
  const top = y(maxPos);
  const bottom = y(minPos) + (hasLabels ? 12 : 0);
  const firstX = CLEF_W + 14;
  const width = firstX + Math.max(1, notes.length) * noteSpacing + 4;

  const clefGlyph = clef === 'treble' ? GLYPHS.gClef : GLYPHS.fClef;
  const clefY = clef === 'treble' ? y(2) : y(6);

  return (
    <svg
      className={className}
      viewBox={`0 ${top} ${width} ${bottom - top}`}
      role="img"
      aria-label={title ?? `${clef} clef staff`}
    >
      {[0, 2, 4, 6, 8].map((p) => (
        <line key={p} x1={2} x2={width - 2} y1={y(p)} y2={y(p)} className="staff-line" />
      ))}
      <path d={clefGlyph.d} transform={`translate(5 ${clefY}) scale(${GLYPH_SCALE})`} className="clef" />
      {notes.map((n, i) => {
        const cx = firstX + i * noteSpacing + noteSpacing / 2;
        const x = cx - NOTE_W / 2;
        return (
          <g
            key={i}
            className={`note${n.ghost ? ' ghost' : ''}${n.onClick ? ' clickable' : ''}`}
            onClick={n.onClick}
            role={n.onClick ? 'button' : undefined}
            aria-label={n.ariaLabel}
          >
            {n.onClick && <rect x={cx - noteSpacing / 2} y={top} width={noteSpacing} height={bottom - top} fill="transparent" />}
            {ledgerLines(n.position).map((lp) => (
              <line key={lp} x1={x - LEDGER_EXTRA} x2={x + NOTE_W + LEDGER_EXTRA} y1={y(lp)} y2={y(lp)} className="staff-line ledger" />
            ))}
            <path
              d={GLYPHS.noteheadWhole.d}
              transform={`translate(${x} ${y(n.position)}) scale(${GLYPH_SCALE})`}
              style={n.colour ? { fill: n.colour } : undefined}
              className="notehead"
            />
            {n.label && (
              <text x={cx} y={bottom - 3} textAnchor="middle" className="note-label" style={n.labelColour ? { fill: n.labelColour } : undefined}>
                {n.label}
              </text>
            )}
          </g>
        );
      })}
    </svg>
  );
}
