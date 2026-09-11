/**
 * Generates plucked-string samples (E1 through E6, chromatic) using the
 * Karplus-Strong algorithm, written as 16-bit PCM mono WAV files into
 * public/sounds/. Covers guitar, bass guitar and ukulele. No external assets
 * or network access required.
 *
 * Run with: node scripts/generate-samples.mjs
 */
import { writeFileSync, mkdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const OUT_DIR = path.join(__dirname, '..', 'public', 'sounds')
mkdirSync(OUT_DIR, { recursive: true })

const SAMPLE_RATE = 44100
const DURATION_SECONDS = 2.5

const PITCH_CLASSES = ['C', 'Cs', 'D', 'Ds', 'E', 'F', 'Fs', 'G', 'Gs', 'A', 'As', 'B']

/** Builds the chromatic note list from C1 through E6 (matches AudioPlayer.ts). */
function buildNoteList() {
  const notes = []
  for (let octave = 1; octave <= 6; octave++) {
    for (const pc of PITCH_CLASSES) {
      notes.push({ pc, octave })
      if (octave === 6 && pc === 'E') return notes
    }
  }
  return notes
}

function midiNumber(pc, octave) {
  const semitone = PITCH_CLASSES.indexOf(pc)
  return (octave + 1) * 12 + semitone
}

function frequencyForMidi(midi) {
  return 440 * Math.pow(2, (midi - 69) / 12)
}

/**
 * Karplus-Strong plucked string synthesis.
 * Produces a natural-sounding decaying pluck for the given frequency.
 */
function synthesizePluck(frequency, sampleRate, durationSeconds) {
  const totalSamples = Math.floor(sampleRate * durationSeconds)
  const bufferLength = Math.max(2, Math.round(sampleRate / frequency))
  const ringBuffer = new Float32Array(bufferLength)

  // Seed the ring buffer with filtered noise (the "pluck")
  for (let i = 0; i < bufferLength; i++) {
    ringBuffer[i] = Math.random() * 2 - 1
  }
  // Light smoothing of the initial noise burst for a less harsh attack
  for (let i = 1; i < bufferLength; i++) {
    ringBuffer[i] = 0.5 * ringBuffer[i] + 0.5 * ringBuffer[i - 1]
  }

  const output = new Float32Array(totalSamples)
  // Decay factor tuned for a natural guitar-like sustain (~2-3s)
  const decay = 0.9965 + Math.min(0.003, frequency / 100000)
  let idx = 0
  for (let n = 0; n < totalSamples; n++) {
    const current = ringBuffer[idx]
    const next = ringBuffer[(idx + 1) % bufferLength]
    const averaged = decay * 0.5 * (current + next)
    output[n] = current
    ringBuffer[idx] = averaged
    idx = (idx + 1) % bufferLength
  }

  // Attack envelope (avoid a click at sample start) + overall gain
  const attackSamples = Math.floor(sampleRate * 0.002)
  for (let n = 0; n < attackSamples; n++) {
    output[n] *= n / attackSamples
  }

  // Normalize to a safe peak level
  let peak = 0
  for (let n = 0; n < totalSamples; n++) peak = Math.max(peak, Math.abs(output[n]))
  const gain = peak > 0 ? 0.85 / peak : 1
  for (let n = 0; n < totalSamples; n++) output[n] *= gain

  return output
}

/** Encodes Float32 samples (-1..1) as a 16-bit PCM mono WAV file buffer. */
function encodeWav(samples, sampleRate) {
  const bytesPerSample = 2
  const dataSize = samples.length * bytesPerSample
  const buffer = Buffer.alloc(44 + dataSize)

  buffer.write('RIFF', 0)
  buffer.writeUInt32LE(36 + dataSize, 4)
  buffer.write('WAVE', 8)
  buffer.write('fmt ', 12)
  buffer.writeUInt32LE(16, 16) // fmt chunk size
  buffer.writeUInt16LE(1, 20) // PCM
  buffer.writeUInt16LE(1, 22) // mono
  buffer.writeUInt32LE(sampleRate, 24)
  buffer.writeUInt32LE(sampleRate * bytesPerSample, 28) // byte rate
  buffer.writeUInt16LE(bytesPerSample, 32) // block align
  buffer.writeUInt16LE(16, 34) // bits per sample
  buffer.write('data', 36)
  buffer.writeUInt32LE(dataSize, 40)

  let offset = 44
  for (let i = 0; i < samples.length; i++) {
    const clamped = Math.max(-1, Math.min(1, samples[i]))
    buffer.writeInt16LE(Math.round(clamped * 32767), offset)
    offset += bytesPerSample
  }
  return buffer
}

const notes = buildNoteList()
console.log(`Generating ${notes.length} samples (Karplus-Strong synthesis)...`)

for (const { pc, octave } of notes) {
  const midi = midiNumber(pc, octave)
  const freq = frequencyForMidi(midi)
  const samples = synthesizePluck(freq, SAMPLE_RATE, DURATION_SECONDS)
  const wav = encodeWav(samples, SAMPLE_RATE)
  const filename = `${pc}${octave}.wav`
  writeFileSync(path.join(OUT_DIR, filename), wav)
}

console.log(`Done. Wrote ${notes.length} .wav files to ${OUT_DIR}`)
