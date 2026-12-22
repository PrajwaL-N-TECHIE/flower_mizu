import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import { EffectComposer, Bloom, Vignette } from '@react-three/postprocessing'
import * as THREE from 'three'
import TypographyFlower from './TypographyFlower'
import StarfieldSky from './StarfieldSky'
import Butterfly from './Butterfly'
import ReflectiveFloor from './ReflectiveFloor'
import ParticleSystem from './ParticleSystem'
import CameraController from './CameraController'
import { createGrowthTimeline } from '../animations/growthTimeline'
import { STEMS } from '../utils/petalCoordinates'

function Lighting() {
  return (
    <>
      <ambientLight intensity={1.15} color="#f5e9f2" />
      <pointLight position={[-3.5, 9, -4.5]} intensity={55} distance={36} color="#ffd6e5" />
      <spotLight position={[6, 11, 5]} angle={0.54} penumbra={1} intensity={82} color="#ffe3ab" />
    </>
  )
}

/** Soft volumetric radial glow tucked inside the hero lily throat — breathes open with uBloom. */
function ThroatGlow({ headBase, uniforms }) {
  const spriteRef = useRef()
  const tex = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = c.height = 256
    const g = c.getContext('2d')
    const grd = g.createRadialGradient(128, 128, 0, 128, 128, 128)
    grd.addColorStop(0.0, 'rgba(255, 224, 150, 0.50)')
    grd.addColorStop(0.28, 'rgba(242, 74, 146, 0.25)')
    grd.addColorStop(0.62, 'rgba(130, 18, 72, 0.08)')
    grd.addColorStop(1.0, 'rgba(6, 3, 10, 0)')
    g.fillStyle = grd
    g.fillRect(0, 0, 256, 256)
    return new THREE.CanvasTexture(c)
  }, [])
  useFrame(() => {
    if (!spriteRef.current) return
    const open = THREE.MathUtils.smoothstep(uniforms.uBloom.value, 0.12, 0.92)
    const pulse = 0.92 + 0.08 * Math.sin(uniforms.uTime.value * 1.35)
    spriteRef.current.material.opacity = open * 0.44 * pulse
    const s = 3.2 + open * 3.1 * pulse
    spriteRef.current.scale.set(s, s, 1)
  })
  return (
    <sprite
      ref={spriteRef}
      position={[headBase.x - 0.28, headBase.y + 0.95, headBase.z - 0.35]}
      renderOrder={0}
    >
      <spriteMaterial map={tex} transparent depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
    </sprite>
  )
}

export default function Experience({ atlas, flower, playId, started = true, timeRef, seekRequestRef, profile, onFreeChange }) {
  const [free, setFree] = useState(false)
  const tlRef = useRef()
  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 }, uGrow: { value: 0 }, uAssemble: { value: 0 }, uBudScale: { value: 0.16 },
      uBloom: { value: 0 }, uLeaf: { value: 0 }, uLeafOpen: { value: 0 }, uSway: { value: 0 },
      uDust: { value: 0 }, uPortrait: { value: 0 },
      uP0: { value: STEMS.map((s) => s.P0.clone()) },
      uP1: { value: STEMS.map((s) => s.P1.clone()) },
      uP2: { value: STEMS.map((s) => s.P2.clone()) },
      uP3: { value: STEMS.map((s) => s.P3.clone()) },
    }),
    []
  )
  const cam = useMemo(() => ({}), [])

  useLayoutEffect(() => {
    setFree(false)
    onFreeChange?.(false)
    if (timeRef) timeRef.current = 0
    const tl = createGrowthTimeline(uniforms, cam, {
      onComplete: () => {
        setFree(true)
        onFreeChange?.(true)
      },
    })
    tlRef.current = tl
    const q = new URLSearchParams(window.location.search)
    const seek = Number(q.get('seek'))
    if (seek && playId === 0) {
      tl.seek(seek)
      if (timeRef) timeRef.current = tl.time()
      if (q.has('pause')) tl.pause()
    } else if (!started) {
      tl.pause(0)
    }
    return () => {
      tl.kill()
      tlRef.current = null
    }
  }, [uniforms, cam, playId, timeRef, onFreeChange])

  useLayoutEffect(() => {
    const tl = tlRef.current
    if (!tl || !started) return
    const q = new URLSearchParams(window.location.search)
    if (q.has('pause')) return
    if (tl.paused()) tl.play()
  }, [started])

  useFrame((_, dt) => {
    uniforms.uTime.value += Math.min(dt, 0.05)
    const tl = tlRef.current
    if (!tl) return
    if (seekRequestRef && seekRequestRef.current !== null) {
      const targetTime = seekRequestRef.current
      seekRequestRef.current = null
      tl.seek(targetTime)
      if (targetTime < tl.duration() - 0.1) {
        setFree(false)
        onFreeChange?.(false)
        tl.play()
      }
    }
    if (timeRef) timeRef.current = tl.time()
  })

  return (
    <>
      <color attach="background" args={['#06030a']} />
      <fogExp2 attach="fog" args={['#06030a', 0.020]} />
      <Lighting />
      <StarfieldSky uniforms={uniforms} isMobile={profile.isMobile} />
      <ThroatGlow headBase={flower.headBase} uniforms={uniforms} />
      <TypographyFlower atlas={atlas} flower={flower} uniforms={uniforms} />
      <Butterfly uniforms={uniforms} timeRef={timeRef} />
      <ParticleSystem
        uniforms={uniforms}
        headBase={flower.headBase}
        count={profile.ambientCount}
        pollenCount={profile.pollenCount}
      />
      <ReflectiveFloor uniforms={uniforms} resolution={profile.reflectorRes} />
      <CameraController cam={cam} uniforms={uniforms} free={free} />
      <EffectComposer multisampling={profile.multisampling}>
        <Bloom mipmapBlur luminanceThreshold={0.78} luminanceSmoothing={0.28} intensity={0.44} radius={0.64} />
        <Vignette eskil={false} offset={0.28} darkness={0.56} />
      </EffectComposer>
    </>
  )
}
