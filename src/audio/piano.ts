// A small synthesised piano-like tone (no samples to download, works offline).
import { type Pitch, frequency } from '../music/notes';

let ctx: AudioContext | undefined;

function audio(): AudioContext | undefined {
  if (!ctx) {
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return undefined;
    ctx = new Ctor();
  }
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

/** Call from a tap handler early on so iOS lets sound play later. */
export function unlockAudio(): void {
  audio();
}

const PARTIALS = [
  { ratio: 1, gain: 1, decay: 1.6 },
  { ratio: 2, gain: 0.45, decay: 1.0 },
  { ratio: 3, gain: 0.22, decay: 0.7 },
  { ratio: 4, gain: 0.12, decay: 0.5 },
  { ratio: 5, gain: 0.06, decay: 0.35 },
];

export function playPitch(pitch: Pitch, duration = 1.4): void {
  const ac = audio();
  if (!ac) return;
  const f = frequency(pitch);
  const t = ac.currentTime + 0.005;
  const master = ac.createGain();
  // Lower notes are perceived as quieter; give them a little lift.
  master.gain.value = 0.22 * Math.min(1.6, Math.max(0.8, 300 / f));
  master.connect(ac.destination);
  for (const p of PARTIALS) {
    if (f * p.ratio > 12000) continue;
    const osc = ac.createOscillator();
    osc.type = 'sine';
    osc.frequency.value = f * p.ratio;
    const g = ac.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(p.gain, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + Math.min(duration, p.decay));
    osc.connect(g).connect(master);
    osc.start(t);
    osc.stop(t + duration + 0.05);
  }
}
