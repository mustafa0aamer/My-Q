let sharedAudioCtx: AudioContext | null = null

function getOrCreateAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext
  if (!Ctx) return null
  if (!sharedAudioCtx) {
    sharedAudioCtx = new Ctx()
  }
  return sharedAudioCtx
}

/**
 * Call inside a user click gesture (e.g. pressing Start Timer) so browsers
 * keep the AudioContext unlocked when the timer finishes 25-30 minutes later.
 */
export function unlockNotificationAudio(): void {
  try {
    const ctx = getOrCreateAudioContext()
    if (ctx && ctx.state === 'suspended') {
      void ctx.resume()
    }
  } catch {
    // Ignore audio context restriction
  }
}

function scheduleTone(
  ctx: AudioContext,
  freqHz: number,
  startOffsetSec: number,
  durationSec: number,
  peakGain: number = 0.22,
): void {
  const now = ctx.currentTime + startOffsetSec
  const osc = ctx.createOscillator()
  const gain = ctx.createGain()

  osc.type = 'sine'
  osc.frequency.setValueAtTime(freqHz, now)

  gain.gain.setValueAtTime(0.0001, now)
  gain.gain.exponentialRampToValueAtTime(peakGain, now + 0.02)
  gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec)

  osc.connect(gain)
  gain.connect(ctx.destination)

  osc.start(now)
  osc.stop(now + durationSec + 0.03)
}

/**
 * Pleasant ascending three-note bell chord when a Focus session finishes.
 */
export function playFocusCompleteSound(): void {
  try {
    const ctx = getOrCreateAudioContext()
    if (!ctx) return
    if (ctx.state === 'suspended') {
      void ctx.resume()
    }
    // C5 -> E5 -> G5 -> C6 warm completion chime
    scheduleTone(ctx, 523.25, 0.0, 0.32, 0.22)
    scheduleTone(ctx, 659.25, 0.16, 0.34, 0.22)
    scheduleTone(ctx, 783.99, 0.32, 0.42, 0.24)
    scheduleTone(ctx, 1046.5, 0.5, 0.65, 0.2)
  } catch {
    // Ignore audio error
  }
}

/**
 * Crisp two-pulse alert bell when Break finishes and Focus resumes.
 */
export function playBreakCompleteSound(): void {
  try {
    const ctx = getOrCreateAudioContext()
    if (!ctx) return
    if (ctx.state === 'suspended') {
      void ctx.resume()
    }
    // G5 -> C6 double chime
    scheduleTone(ctx, 783.99, 0.0, 0.24, 0.22)
    scheduleTone(ctx, 987.77, 0.18, 0.28, 0.24)
    scheduleTone(ctx, 783.99, 0.46, 0.24, 0.22)
    scheduleTone(ctx, 1046.5, 0.64, 0.48, 0.25)
  } catch {
    // Ignore audio error
  }
}
