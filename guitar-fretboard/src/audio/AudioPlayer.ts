/**
 * AudioPlayer — low-latency audio service for the Guitar Fretboard Trainer.
 *
 * Architecture:
 *  - Uses the Web Audio API (AudioContext) directly — no <audio> tags
 *  - Samples are preloaded into AudioBuffer objects at startup (zero decode latency on play)
 *  - playNote() is synchronous and supports polyphony (multiple notes at once)
 *  - Falls back to a synthesized oscillator tone if a sample file is missing
 *
 * Sample naming convention:
 *  - Files live in /public/sounds/
 *  - Each file is named by note name with octave, e.g.: E2.wav, A2.wav, C4.wav
 *  - Supported range: E1 to E6 (covers guitar, bass guitar and ukulele)
 *  - Samples are synthesized plucked-string tones (Karplus-Strong), generated
 *    offline by scripts/generate-samples.mjs — no external assets required.
 */

/** Map from note name (e.g. "E2") to decoded AudioBuffer */
type SampleCache = Map<string, AudioBuffer>

/**
 * Note names to preload — covers every instrument's range from E1 (lowest
 * bass guitar open string) to E6. We preload every note chromatically so we
 * can play any fret position on any instrument.
 * (In a production app you'd use fewer samples with pitch-shifting.)
 */
const INSTRUMENT_RANGE_NOTES: string[] = (() => {
  const notes: string[] = []
  const chromaticPitchClasses = [
    'C', 'Cs', 'D', 'Ds', 'E', 'F', 'Fs', 'G', 'Gs', 'A', 'As', 'B',
  ]
  // Range: octave 1 (starting at C1) through octave 6
  for (let octave = 1; octave <= 6; octave++) {
    for (const pc of chromaticPitchClasses) {
      notes.push(`${pc}${octave}`)
      // Stop after E6
      if (octave === 6 && pc === 'E') return notes
    }
  }
  return notes
})()

/**
 * Converts a tonal.js note name (e.g. "C#3") to the filename convention (e.g. "Cs3.wav").
 * The "#" character is replaced with "s" to be filesystem-safe.
 */
function noteNameToFilename(noteName: string): string {
  return noteName.replace('#', 's') + '.wav'
}

/**
 * AudioPlayer class — singleton-style service.
 *
 * Usage:
 * ```ts
 * const player = new AudioPlayer()
 * await player.preload()
 * player.playNote('E2')
 * ```
 */
export class AudioPlayer {
  private context: AudioContext | null = null
  private cache: SampleCache = new Map()
  private masterGain: GainNode | null = null
  private isPreloaded = false

  /** Initialize AudioContext. Must be called in response to a user gesture. */
  private ensureContext(): AudioContext {
    if (!this.context || this.context.state === 'closed') {
      this.context = new window.AudioContext()
      this.masterGain = this.context.createGain()
      this.masterGain.gain.value = 0.8
      this.masterGain.connect(this.context.destination)
    }
    // Resume if suspended (browser autoplay policy)
    if (this.context.state === 'suspended') {
      this.context.resume()
    }
    return this.context
  }

  /**
   * Preloads all guitar note samples from /public/sounds/ into AudioBuffer cache.
   * Call this once at application startup.
   *
   * Notes that fail to load (missing files) are skipped silently —
   * playNote() will fall back to oscillator synthesis for those notes.
   */
  async preload(): Promise<void> {
    if (this.isPreloaded) return
    const ctx = this.ensureContext()

    const loadPromises = INSTRUMENT_RANGE_NOTES.map(async (noteName) => {
      const filename = noteNameToFilename(noteName)
      const url = `${import.meta.env.BASE_URL}sounds/${filename}`
      try {
        const response = await fetch(url)
        if (!response.ok) return // File not found, skip
        const arrayBuffer = await response.arrayBuffer()
        const audioBuffer = await ctx.decodeAudioData(arrayBuffer)
        this.cache.set(noteName, audioBuffer)
      } catch {
        // Skip missing or corrupted samples
      }
    })

    await Promise.allSettled(loadPromises)
    this.isPreloaded = true
    console.log(
      `[AudioPlayer] Preloaded ${this.cache.size} / ${INSTRUMENT_RANGE_NOTES.length} samples`,
    )
  }

  /**
   * Plays a note by name immediately with zero scheduling delay.
   * Supports polyphony — call multiple times rapidly for chords.
   *
   * @param noteName - Full note name with octave, e.g. "E2", "C#4"
   *
   * Playback logic:
   *  1. If sample is in cache → play preloaded AudioBuffer (low latency)
   *  2. If not in cache → synthesize with oscillator (fallback)
   */
  playNote(noteName: string): void {
    const ctx = this.ensureContext()

    const cacheKey = this.findCacheKey(noteName)

    if (cacheKey && this.cache.has(cacheKey)) {
      this.playBuffer(ctx, this.cache.get(cacheKey)!)
    } else {
      this.synthesizeNote(ctx, noteName)
    }
  }

  /**
   * Looks up the cache key for a note, handling enharmonic variants.
   * e.g. "Bb3" maps to "As3" if "As3" is in cache but "Bb3" is not.
   */
  private findCacheKey(noteName: string): string | null {
    // Direct match first (e.g. "E2")
    const direct = noteName.replace('#', 's')
    if (this.cache.has(direct)) return direct

    // Try flats → sharps enharmonic (e.g. Bb3 → As3)
    const flatToSharp: Record<string, string> = {
      Db: 'Cs', Eb: 'Ds', Gb: 'Fs', Ab: 'Gs', Bb: 'As',
    }
    for (const [flat, sharp] of Object.entries(flatToSharp)) {
      if (noteName.startsWith(flat)) {
        const enharmonic = sharp + noteName.slice(flat.length)
        if (this.cache.has(enharmonic)) return enharmonic
      }
    }

    return null
  }

  /**
   * Schedules playback of a preloaded AudioBuffer.
   * Creates a new BufferSourceNode per call (required by Web Audio spec for polyphony).
   */
  private playBuffer(ctx: AudioContext, buffer: AudioBuffer): void {
    const source = ctx.createBufferSource()
    source.buffer = buffer

    // Short fade-out to avoid clicking at sample end
    const gainNode = ctx.createGain()
    gainNode.gain.setValueAtTime(1, ctx.currentTime)
    gainNode.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 3)

    source.connect(gainNode)
    gainNode.connect(this.masterGain ?? ctx.destination)
    source.start(ctx.currentTime)
  }

  /**
   * Fallback: synthesizes a note using an oscillator.
   * Used when the sample file is not available.
   *
   * @param ctx - AudioContext
   * @param noteName - Note name to synthesize (tonal.js format)
   */
  private synthesizeNote(ctx: AudioContext, noteName: string): void {
    // Compute frequency from MIDI note number
    const midi = this.noteNameToMidi(noteName)
    if (midi === null) return

    const frequency = 440 * Math.pow(2, (midi - 69) / 12)

    const oscillator = ctx.createOscillator()
    oscillator.type = 'triangle'
    oscillator.frequency.setValueAtTime(frequency, ctx.currentTime)

    const gainNode = ctx.createGain()
    gainNode.gain.setValueAtTime(0.3, ctx.currentTime)
    gainNode.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 1.5)

    oscillator.connect(gainNode)
    gainNode.connect(this.masterGain ?? ctx.destination)

    oscillator.start(ctx.currentTime)
    oscillator.stop(ctx.currentTime + 1.5)
  }

  /**
   * Converts a note name (e.g. "E2", "C#4", "Bb3") to its MIDI number.
   *
   * Accidentals are matched here, not stripped afterwards: the old pattern
   * left "#" out of the character class, so every sharp failed to parse and
   * the oscillator fallback stayed silent for exactly the notes most likely
   * to be missing a sample.
   */
  private noteNameToMidi(noteName: string): number | null {
    const naturals: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }
    const match = noteName.match(/^([A-G])([#s]|b)?(-?\d+)$/)
    if (!match) return null

    const [, letter, accidental, octaveStr] = match
    const semitone = naturals[letter!]!
    const offset = accidental === undefined ? 0 : accidental === 'b' ? -1 : 1

    return (parseInt(octaveStr!, 10) + 1) * 12 + semitone + offset
  }

  /**
   * Plays a list of notes in sequence, one after another, with a fixed
   * delay between each — used to preview a scale or chord across the neck.
   *
   * @param noteNames - Notes to play in order, e.g. ['E2', 'G2', 'A2', ...]
   * @param stepMs - Delay between the start of each note, in milliseconds
   * @param onNoteStart - Called with the index right as each note begins playing,
   *   so the UI can highlight the exact fret making the sound in sync with the audio
   * @returns Promise that resolves once the whole sequence has been scheduled to finish
   */
  playSequence(
    noteNames: string[],
    stepMs = 200,
    onNoteStart?: (index: number) => void,
  ): Promise<void> {
    return new Promise((resolve) => {
      if (noteNames.length === 0) {
        resolve()
        return
      }
      noteNames.forEach((noteName, i) => {
        setTimeout(() => {
          this.playNote(noteName)
          onNoteStart?.(i)
        }, i * stepMs)
      })
      setTimeout(resolve, noteNames.length * stepMs)
    })
  }

  /**
   * Sets the master volume (0.0 to 1.0).
   */
  setVolume(value: number): void {
    if (this.masterGain) {
      this.masterGain.gain.value = Math.max(0, Math.min(1, value))
    }
  }

  /**
   * Returns true if samples have been preloaded.
   */
  get loaded(): boolean {
    return this.isPreloaded
  }

  /**
   * Returns the number of cached samples.
   */
  get cacheSize(): number {
    return this.cache.size
  }
}

/** Singleton instance for use across the app */
export const audioPlayer = new AudioPlayer()
