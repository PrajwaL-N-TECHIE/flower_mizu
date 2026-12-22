import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import * as THREE from 'three'
import { STEM } from '../utils/petalCoordinates'

const DEG = Math.PI / 180

/**
 * Scripted cinematography while the bouquet & portrait unfold, then smooth OrbitControls.
 * Tuned specifically for iPhone 14 portrait screens (aspect ~0.46) as well as widescreen desktops.
 */
export default function CameraController({ cam, uniforms, free }) {
  const { camera, size } = useThree()
  const controls = useRef()
  const target = useRef(new THREE.Vector3(0, 1.4, 0))
  const curve = useMemo(() => new THREE.CubicBezierCurve3(STEM.P0, STEM.P1, STEM.P2, STEM.P3), [])
  const tmp = useMemo(() => new THREE.Vector3(), [])

  const view = useMemo(() => new URLSearchParams(window.location.search).get('view')?.split(',').map(Number), [])

  useFrame(() => {
    if (free) return
    if (view) Object.assign(cam, { radius: view[0], az: view[1], el: view[2], ty: view[3], follow: 0 })
    curve.getPoint(uniforms.uGrow.value, tmp)
    tmp.y += 0.35 + 0.55 * uniforms.uBudScale.value
    const aspect = size.width / Math.max(1, size.height)
    const isPortrait = aspect < 0.78
    // On iPhone 14 (aspect ≈ 0.46), slightly lift the look target so the portrait, bouquet & reflection
    // all stay beautifully framed ABOVE the bottom caption safe area.
    const tyAdj = cam.ty + (isPortrait ? -0.35 * (1 - cam.follow) : 0)
    const fixed = new THREE.Vector3(0, tyAdj, 0)
    target.current.copy(fixed).lerp(tmp, cam.follow)
    // Pull distance out gracefully on narrow portrait phones without distorting perspective
    const rScale = isPortrait ? 1 / Math.max(0.58, aspect * 1.24) : 1 / Math.min(1, aspect * 0.95)
    const r = cam.radius * rScale
    const az = cam.az * DEG, el = cam.el * DEG
    camera.position.set(
      target.current.x + r * Math.cos(el) * Math.sin(az),
      Math.max(0.35, target.current.y + r * Math.sin(el)),
      target.current.z + r * Math.cos(el) * Math.cos(az)
    )
    camera.lookAt(target.current)
  })

  useEffect(() => {
    if (free && controls.current) {
      controls.current.target.copy(target.current)
      controls.current.update()
    }
  }, [free])

  return (
    <OrbitControls
      ref={controls}
      enabled={free}
      enableDamping
      dampingFactor={0.07}
      autoRotate={free}
      autoRotateSpeed={0.28}
      minDistance={3.2}
      maxDistance={46}
      maxPolarAngle={Math.PI / 2 - 0.04}
      enablePan={false}
    />
  )
}
