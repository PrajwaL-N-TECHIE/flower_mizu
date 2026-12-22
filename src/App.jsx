import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Canvas } from '@react-three/fiber'
import * as THREE from 'three'
import languages from './utils/languageData.json'
import { loadFonts } from './utils/fonts'
import { buildAtlas } from './utils/textAtlas'
import { buildFlower } from './utils/petalCoordinates'
import { getProfile } from './utils/device'
import { soundscape } from './audio/soundscape'
import Experience from './components/Experience'
import StoryOverlay from './components/StoryOverlay'

export default function App() {
  const [data, setData] = useState(null)
  const [playId, setPlayId] = useState(0)
  const timeRef = useRef(0)
  const seekRequestRef = useRef(null)
  const profile = useMemo(() => getProfile(), [])

  const handleReplay = useCallback(() => {
    timeRef.current = 0
    seekRequestRef.current = null
    setPlayId((n) => n + 1)
  }, [])

  useEffect(() => {
    loadFonts().then((stacks) => {
      const atlas = buildAtlas(languages, stacks)
      const t0 = performance.now()
      const flower = buildFlower(atlas.entries, { density: profile.flowerDensity })
      console.info(`[bouquet] ${flower.count} sentences · ${flower.languages} languages · ${profile.isMobile ? 'mobile' : 'desktop'} · ${(performance.now() - t0) | 0} ms`)
      setData({ atlas, flower })
    })
  }, [profile])

  // Silently unlock ambient Web Audio on the viewer's first natural tap/interaction (no intro screen)
  useEffect(() => {
    const unlockAudio = () => {
      soundscape.setEnabled(true)
      const t = timeRef.current || 0
      soundscape.setChapter(Math.min(5, Math.floor(t / 6.5)))
      window.removeEventListener('pointerdown', unlockAudio)
      window.removeEventListener('keydown', unlockAudio)
    }
    window.addEventListener('pointerdown', unlockAudio, { passive: true })
    window.addEventListener('keydown', unlockAudio)
    return () => {
      window.removeEventListener('pointerdown', unlockAudio)
      window.removeEventListener('keydown', unlockAudio)
    }
  }, [])

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'r' || e.key === 'R') handleReplay()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [handleReplay])

  useEffect(() => () => soundscape.dispose(), [])

  return (
    <>
      <Canvas
        dpr={profile.dpr}
        gl={{
          antialias: false,
          powerPreference: 'high-performance',
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.06,
        }}
        camera={{ fov: profile.isMobile ? 42 : 38, near: 0.05, far: 250, position: [3, 2, 4] }}
      >
        {data && (
          <Experience
            key={playId}
            atlas={data.atlas}
            flower={data.flower}
            playId={playId}
            started
            timeRef={timeRef}
            seekRequestRef={seekRequestRef}
            profile={profile}
          />
        )}
      </Canvas>
      <StoryOverlay timeRef={timeRef} started />
    </>
  )
}
