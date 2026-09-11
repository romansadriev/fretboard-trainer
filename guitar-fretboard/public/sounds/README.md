# Instrument Sounds

This folder is preloaded with 65 synthesized plucked-string samples (`C1.wav` through
`E6.wav`, chromatic), generated offline by `scripts/generate-samples.mjs` using the
Karplus-Strong plucked-string algorithm. No network access or external assets required.
The range covers guitar, bass guitar and ukulele.

Regenerate them anytime with:

```powershell
node scripts/generate-samples.mjs
```

## Naming Convention

Files are named using the note name + octave, with `#` replaced by `s`:

| Note | Filename |
|------|----------|
| E2 | `E2.wav` |
| A2 | `A2.wav` |
| C#3 | `Cs3.wav` |
| D3 | `D3.wav` |
| F#4 | `Fs4.wav` |

## Using real recorded samples instead

Drop `.wav` or re-point `AudioPlayer.ts`'s `noteNameToFilename` at `.mp3` files
recorded from a real guitar, using the same naming convention above, to replace
the synthesized tones. If a file is missing, the app falls back to live
oscillator synthesis automatically — no configuration needed.
