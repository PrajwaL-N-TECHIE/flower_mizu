import { useEffect, useRef, useState } from 'react'
import { CHAPTERS, STORY_DURATION, getChapterIndex } from '../story/chapters'
import { soundscape } from '../audio/soundscape'

/**
 * Pure, distraction-free poetic lines synced to the 40-second lily bouquet timeline.
 */
export default function StoryOverlay({ timeRef, started }) {
  const [state, setState] = useState({ t: 0, idx: 0 })
  const prevChapterRef = useRef(-1)

  useEffect(() => {
    if (!started) return
    let raf
    const tick = () => {
      const t = Math.min(STORY_DURATION, Math.max(0, timeRef.current || 0))
      const idx = getChapterIndex(t)
      if (idx !== prevChapterRef.current) {
        prevChapterRef.current = idx
        soundscape.setChapter(idx)
      }
      setState((prev) => (Math.abs(prev.t - t) > 0.05 || prev.idx !== idx ? { t, idx } : prev))
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [timeRef, started])

  if (!started) return null

  const chapter = CHAPTERS[state.idx]
  const local = state.t - chapter.start
  const dur = chapter.end - chapter.start
  let opacity = 1
  if (local < 0.85) opacity = Math.max(0, local / 0.85)
  else if (!chapter.finale && local > dur - 0.9) opacity = Math.max(0, (dur - local) / 0.9)

  return (
    <div className="story-overlay" aria-live="polite">
      <div className="story-scrim-bottom" />

        <div
        key={chapter.id}
        className={`story-caption ${chapter.finale ? 'is-finale' : ''}`}
        style={{
          opacity,
          transform: `translateY(${(1 - opacity) * 8}px)`,
        }}
      >
        {chapter.name && <p className="story-name">{chapter.name}</p>}
        <p className="story-line">{chapter.line}</p>
      </div>
    </div>
  )
}
