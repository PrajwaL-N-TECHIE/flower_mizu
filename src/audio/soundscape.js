// Pure Web Audio ambient soundscape (zero external files, safe for iOS Safari autoplay policy).
// Synthesizes a warm velvet pad drone + delicate crystalline harp chimes at each chapter transition.

const CHORD_FREQS = [
  [146.83, 220.0, 293.66, 369.99],   // Ch I   · Dmaj7-like whisper
  [164.81, 246.94, 329.63, 415.30],  // Ch II  · Emaj / rising
  [174.61, 220.0, 261.63, 329.63],   // Ch III · Fmaj7
  [196.0, 246.94, 293.66, 392.0],    // Ch IV  · G6 opening
  [220.0, 277.18, 329.63, 440.0],    // Ch V   · A bloom
  [146.83, 220.0, 277.18, 369.99],   // Finale · Dmaj7 serene resolve
]

const CHIME_NOTES = [587.33, 659.25, 739.99, 880.0, 987.77, 1174.66] // D major pentatonic shimmer

class AmbientSoundscape {
  constructor() {
    this.ctx = null
    this.master = null
    this.padVoices = []
    this.enabled = false
  }

  ensureContext() {
    if (this.ctx) return
    const AC = window.AudioContext || window.webkitAudioContext
    if (!AC) return
    const ctx = new AC()
    const master = ctx.createGain()
    master.gain.value = 0.0001

    // Soft low-pass filter to keep everything velvety and warm
    const lpf = ctx.createBiquadFilter()
    lpf.type = 'lowpass'
    lpf.frequency.value = 1100
    lpf.Q.value = 0.6

    lpf.connect(master)
    master.connect(ctx.destination)

    // 4 gentle detuned sine/triangle voices forming the ambient pad
    const voices = CHORD_FREQS[0].map((freq, idx) => {
      const osc = ctx.createOscillator()
      osc.type = idx % 2 === 0 ? 'sine' : 'triangle'
      osc.frequency.value = freq
      const g = ctx.createGain()
      g.gain.value = idx === 0 ? 0.09 : 0.045
      osc.connect(g)
      g.connect(lpf)
      osc.start()
      return { osc, gain: g }
    })

    this.ctx = ctx
    this.master = master
    this.lpf = lpf
    this.padVoices = voices
  }

  setEnabled(on) {
    this.enabled = on
    if (on) {
      this.ensureContext()
      if (!this.ctx) return
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {})
      const now = this.ctx.currentTime
      this.master.gain.cancelScheduledValues(now)
      this.master.gain.setTargetAtTime(0.42, now, 0.8)
    } else if (this.ctx) {
      const now = this.ctx.currentTime
      this.master.gain.cancelScheduledValues(now)
      this.master.gain.setTargetAtTime(0.0001, now, 0.35)
    }
  }

  setChapter(idx) {
    if (!this.enabled || !this.ctx || !this.padVoices.length) return
    const chord = CHORD_FREQS[Math.min(CHORD_FREQS.length - 1, Math.max(0, idx))]
    const now = this.ctx.currentTime
    // Glide pad gently into new chord
    this.padVoices.forEach((v, i) => {
      v.osc.frequency.cancelScheduledValues(now)
      v.osc.frequency.setTargetAtTime(chord[i], now, 1.4)
    })
    // Open filter subtly as the lily blooms
    const cutoff = 850 + idx * 240
    this.lpf.frequency.setTargetAtTime(cutoff, now, 1.8)
    // Delicate harp-like crystalline shimmer arpeggio
    const notes = idx === 5 ? [0, 2, 3, 5] : [idx % 4, (idx + 2) % 6]
    notes.forEach((nIdx, k) => {
      this.playChime(CHIME_NOTES[nIdx], now + k * 0.28, idx === 5 ? 0.08 : 0.06)
    })
  }

  playChime(freq, startTime, peak = 0.06) {
    if (!this.ctx || !this.master) return
    const osc = this.ctx.createOscillator()
    const osc2 = this.ctx.createOscillator()
    const g = this.ctx.createGain()
    osc.type = 'sine'
    osc2.type = 'sine'
    osc.frequency.value = freq
    osc2.frequency.value = freq * 2.0
    const g2 = this.ctx.createGain()
    g2.gain.value = 0.22

    g.gain.setValueAtTime(0.0001, startTime)
    g.gain.linearRampToValueAtTime(peak, startTime + 0.03)
    g.gain.exponentialRampToValueAtTime(0.0001, startTime + 3.2)

    osc.connect(g)
    osc2.connect(g2)
    g2.connect(g)
    g.connect(this.master)

    osc.start(startTime)
    osc2.start(startTime)
    osc.stop(startTime + 3.4)
    osc2.stop(startTime + 3.4)
  }

  dispose() {
    if (!this.ctx) return
    try {
      this.padVoices.forEach((v) => v.osc.stop())
      this.ctx.close()
    } catch (_) {}
    this.ctx = null
    this.padVoices = []
  }
}

export const soundscape = new AmbientSoundscape()
