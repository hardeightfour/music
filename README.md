# Sight-Reading Trainer

A little-and-often app for reading **treble and bass clef** fast, built on how memory actually works. It's an installable web app: phone first, works offline, and also runs on a laptop.

## How it teaches

| Principle | In the app |
|---|---|
| **Retrieval practice** | You always produce the answer (tap the letter or piano key, or type it). All seven letters are always offered, so you can't guess by elimination. |
| **Spaced repetition** | Every note has its own memory model ([FSRS](https://github.com/open-spaced-repetition/ts-fsrs)) and comes back just before you'd forget it. New notes always return the next day, after sleep. |
| **Speed is mastery** | Answers are graded on speed as well as correctness. Notes move from *Learning* → *Learned* → *Fluent* (<1.6 s) → *Automatic* (<0.9 s, 90%+ accurate). |
| **Landmarks, not mnemonics** | You first learn six guide notes (Treble G, Bass F, Middle C in both clefs, Treble C, Bass C). Every other note is taught and corrected as "N steps up or down from a landmark". |
| **Interleaving** | Treble and bass are mixed together once each has a base, and new notes are mixed in with older ones. |
| **Errorful learning** | A wrong answer shows the right key and the landmark route, and you tap the right answer to continue. The note comes back a few trials later. |
| **Mastery-gated pacing** | New notes only arrive once current ones settle, and only in the first session of the day. Extra sessions consolidate. |
| **Fluency building** | A 60-second sprint at the end of each session, weighted towards your slowest notes. |
| **Dual coding** | You hear each note as you name it. In piano mode on a wide screen (phone sideways, tablet, laptop) you tap the exact key, in the right octave, Middle C is where the clefs meet, as on the grand staff: the treble keyboard starts at C4 and the bass keyboard ends at C4, and the keyboard slides between the two when the clef changes (the clock waits for it). Both are one octave while every note you know fits (C3–C5), two octaves once one doesn't; the size never changes mid-session. On a phone held upright you get one big C–B octave and the letter is enough. |

### Seeing progress

- **Heat map:** every note in both clefs, coloured from red (slow or shaky) through amber to green (fast and accurate), with your typical time in seconds. Each note scores 0–100 from accuracy × speed.
- **Ranks:** ten levels from *Tuning Up* to *Maestro*, based on the average score across all notes (unstarted notes count as 0), so they reward both learning more notes and getting quicker.
- **Badges:** 22 to collect, for streaks, sprint scores, flawless sessions, notes reaching Automatic, early-bird and night-owl practice and more. New ones are celebrated on the session summary.

A daily session takes about 5 minutes: warm-up reviews → new notes (introduced next to their landmark, then revisited a few trials later) → mixed practice → sprint → summary.

## Profiles

Each person gets their own profile with separate progress, settings and streak. Data is stored only on the device (`localStorage`). To move a profile between devices (phone ↔ laptop), use **Settings → Export**, then **Import a profile** on the other device.

## Roadmap

- **Phase 1 (this):** note naming in both clefs (C4–A5 treble, E2–C4 bass), FSRS + speed tiers, sessions, sprint, note map, profiles, offline PWA.
- **Phase 2:** interval shapes (2nds to octaves, up and down) and reading short phrases by interval.
- **Phase 3:** more ledger lines, the grand staff, key signatures and scale degrees, and playing on a real keyboard via the microphone.
- **Phase 4:** sight-reading runs in any key, progress charts, optional sync.

The version and build are shown under **Settings → About**, with a *Check for updates* button.

## Development

```bash
npm install
npm run dev       # local dev server
npm test          # unit tests (learning engine, staff geometry, profiles)
npm run build     # type-check + production build into dist/
```

Stack: React + TypeScript + Vite, `ts-fsrs` for scheduling, `vite-plugin-pwa` for offline/installability. Notation is hand-drawn SVG; sound is synthesised with Web Audio (no downloads).

## Deploying

`.github/workflows/deploy.yml` tests and builds every push to `main`, then publishes to GitHub Pages. To turn this on, go to **Settings → Pages → Source: GitHub Actions** (Pages on a private repository needs a paid GitHub plan). Then open the site on your phone and use *Add to Home Screen*.

## Credits

Clef and notehead shapes come from the [Bravura](https://github.com/steinbergmedia/bravura) music font (SIL Open Font License 1.1), via VexFlow's glyph data.
