import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'

// Exact front-upper pearl-ivory petal perch computed directly on Hero Lily (stem 0)
const PERCH = new THREE.Vector3(-2.031, 7.654, -0.131)
const PERCH_NORMAL = new THREE.Vector3(0.344, 0.555, -0.758).normalize()
// Slightly lift along normal so body rests cleanly on top of the petal surface
const LAND_POS = PERCH.clone().addScaledVector(PERCH_NORMAL, 0.14)

// Smooth cubic Bezier curve synced to the 40s timeline:
//   0–20.5s: waiting off-stage in the dark
//   20.5–30.5s: enters from upper starry sky in a graceful sweeping 3D arc around the bouquet
//   30.5–32.5s: decelerates & hovers softly above the chosen hero lily petal
//   32.5–40s+: lands softly, riding the lily's gentle sway with calm basking wingbeats
const FLIGHT_CURVE = new THREE.CatmullRomCurve3([
  new THREE.Vector3(-12.5, 13.8, -6.5),
  new THREE.Vector3(-6.2, 11.4, -5.8),
  new THREE.Vector3(1.8, 10.6, -4.6),
  new THREE.Vector3(4.6, 8.6, -1.8),
  new THREE.Vector3(1.4, 9.5, 1.8),
  new THREE.Vector3(-3.8, 9.4, -0.4),
  new THREE.Vector3(-2.9, 8.5, -1.35),
  new THREE.Vector3(-2.25, 7.95, -0.58),
  LAND_POS.clone(),
], false, 'centripetal', 0.5)

function createWingGeometry() {
  // Sculpted right wing (forewing + scalloped hindwing fused cleanly into a graceful silhouette)
  const s = new THREE.Shape()
  s.moveTo(0, 0.08)
  // Upper sweeping forewing edge
  s.bezierCurveTo(0.18, 0.42, 0.58, 0.72, 0.92, 0.62)
  // Rounded forewing apex
  s.bezierCurveTo(1.12, 0.54, 1.12, 0.24, 0.88, 0.06)
  // Delicate notch between forewing & hindwing
  s.bezierCurveTo(0.76, -0.02, 0.58, -0.06, 0.48, -0.08)
  // Scalloped hindwing sweep
  s.bezierCurveTo(0.72, -0.18, 0.78, -0.46, 0.56, -0.62)
  // Subtle graceful swallowtail lobe
  s.bezierCurveTo(0.42, -0.72, 0.34, -0.82, 0.26, -0.72)
  s.bezierCurveTo(0.16, -0.58, 0.05, -0.42, 0, -0.14)
  s.closePath()

  const geo = new THREE.ShapeGeometry(s, 28)
  // Normalize UVs smoothly to [0..1] for the wing shader
  geo.computeBoundingBox()
  const bb = geo.boundingBox
  const uv = geo.attributes.uv
  const pos = geo.attributes.position
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i)
    // Add delicate organic upward camber toward wingtip
    const z = Math.pow(x, 1.6) * 0.06 - Math.abs(y) * 0.02
    pos.setZ(i, z)
    uv.setXY(i, (x - bb.min.x) / (bb.max.x - bb.min.x), (y - bb.min.y) / (bb.max.y - bb.min.y))
  }
  geo.computeVertexNormals()
  return geo
}

export default function Butterfly({ uniforms, timeRef }) {
  const rootRef = useRef()
  const leftWingRef = useRef()
  const rightWingRef = useRef()
  const trailRef = useRef()

  const tmpPos = useMemo(() => new THREE.Vector3(), [])
  const tmpNext = useMemo(() => new THREE.Vector3(), [])
  const tmpLook = useMemo(() => new THREE.Matrix4(), [])
  const targetQuat = useMemo(() => new THREE.Quaternion(), [])
  const landQuat = useMemo(() => {
    const q = new THREE.Quaternion()
    // Orient gracefully facing upward-front toward the reveal camera on the petal
    const m = new THREE.Matrix4().lookAt(
      LAND_POS,
      LAND_POS.clone().add(new THREE.Vector3(-0.35, 0.65, -0.68)),
      PERCH_NORMAL
    )
    q.setFromRotationMatrix(m)
    return q
  }, [])

  const wingGeo = useMemo(() => createWingGeometry(), [])
  const wingMat = useMemo(() => new THREE.ShaderMaterial({
    uniforms: { uTime: uniforms.uTime, uAlpha: { value: 0 } },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.NormalBlending,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNormal, vViewPos;
      void main() {
        vUv = uv;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vViewPos = -mv.xyz;
        vNormal = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime, uAlpha;
      varying vec2 vUv;
      varying vec3 vNormal, vViewPos;
      void main() {
        if (uAlpha < 0.01) discard;
        vec2 p = vUv;
        float r = length(vec2(p.x * 1.05, (p.y - 0.52) * 1.15));

        // 60/30/10 matched palette: glowing molten-gold heart -> rose-magenta silk -> velvet plum-gold border
        vec3 coreGold = vec3(1.0, 0.88, 0.54);
        vec3 midRose = vec3(0.95, 0.34, 0.60);
        vec3 pearl = vec3(1.0, 0.93, 0.95);
        vec3 edgeDark = vec3(0.18, 0.05, 0.14);

        vec3 col = mix(coreGold, pearl, smoothstep(0.05, 0.32, r));
        col = mix(col, midRose, smoothstep(0.28, 0.62, r));

        // Delicate stained-glass radiating wing veins
        float ang = atan(p.y - 0.52, p.x + 0.04);
        float vein = pow(abs(sin(ang * 11.0 + r * 2.2)), 14.0) * smoothstep(0.08, 0.25, r);
        col = mix(col, vec3(0.32, 0.06, 0.18), vein * 0.55);

        // Velvet dark-plum outer edge band
        float rimBand = smoothstep(0.66, 0.82, r);
        col = mix(col, edgeDark, rimBand * 0.88);

        // Tiny glowing champagne-gold spots dotted along the dark margin
        float spotWave = sin(ang * 20.0) * 0.5 + 0.5;
        float spot = smoothstep(0.84, 0.96, spotWave) * smoothstep(0.71, 0.77, r) * smoothstep(0.86, 0.79, r);
        col += vec3(1.0, 0.86, 0.52) * spot * 1.35;

        // Iridescent fresnel shimmer as the wings catch light
        vec3 V = normalize(vViewPos);
        float fres = pow(1.0 - abs(dot(normalize(vNormal), V)), 2.2);
        col += vec3(1.0, 0.80, 0.58) * fres * (0.42 + 0.14 * sin(uTime * 2.8 + r * 5.0));

        float a = uAlpha * mix(0.92, 0.98, rimBand);
        gl_FragColor = vec4(col, a);
      }
    `,
  }), [uniforms])

  // Subtle trailing golden fairy-dust sparks following the butterfly during flight
  const TRAIL_COUNT = 42
  const trailState = useRef({
    positions: new Float32Array(TRAIL_COUNT * 3),
    ages: new Float32Array(TRAIL_COUNT).fill(10),
    cursor: 0,
    accum: 0,
  })
  const [trailGeo, trailMat] = useMemo(() => {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(TRAIL_COUNT * 3), 3))
    g.setAttribute('age', new THREE.BufferAttribute(new Float32Array(TRAIL_COUNT).fill(10), 1))
    const m = new THREE.ShaderMaterial({
      uniforms: { uPx: { value: Math.min(window.devicePixelRatio || 1, 2) } },
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: /* glsl */ `
        attribute float age; uniform float uPx; varying float vA;
        void main() {
          vec4 mv = viewMatrix * vec4(position, 1.0);
          float life = clamp(1.0 - age / 2.2, 0.0, 1.0);
          gl_PointSize = (1.6 + life * 3.8) * uPx * (10.0 / max(1.0, -mv.z));
          vA = life * life;
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: /* glsl */ `
        varying float vA;
        void main() {
          if (vA < 0.01) discard;
          float d = length(gl_PointCoord - 0.5);
          float a = smoothstep(0.5, 0.0, d);
          gl_FragColor = vec4(vec3(1.0, 0.84, 0.48) * a * a * vA * 0.85, 1.0);
        }
      `,
    })
    return [g, m]
  }, [])

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.05)
    const root = rootRef.current
    if (!root) return
    const tStory = timeRef?.current ?? 0
    const uTime = uniforms.uTime.value

    // Fade in as it enters from the midnight sky (20.5s)
    const appear = THREE.MathUtils.smoothstep(tStory, 20.5, 22.0)
    wingMat.uniforms.uAlpha.value = appear
    root.visible = appear > 0.005

    const flightDur = 12.0
    const uFlight = THREE.MathUtils.clamp((tStory - 20.5) / flightDur, 0, 1)
    // Graceful ease-in-out slowing cleanly to rest at uFlight = 1.0
    const eased = uFlight < 0.82
      ? uFlight / 0.82 * 0.88
      : 0.88 + 0.12 * (1 - Math.pow(1 - (uFlight - 0.82) / 0.18, 2.5))

    const landed = uFlight >= 0.995

    if (!landed) {
      FLIGHT_CURVE.getPointAt(eased, tmpPos)
      FLIGHT_CURVE.getPointAt(Math.min(1, eased + 0.018), tmpNext)
      // Subtle organic flutter bobbing during flight (damps to zero at landing)
      const flutterEnv = 1.0 - THREE.MathUtils.smoothstep(uFlight, 0.78, 1.0)
      tmpPos.y += Math.sin(uTime * 11.0) * 0.08 * flutterEnv
      root.position.copy(tmpPos)

      tmpLook.lookAt(tmpPos, tmpNext, new THREE.Vector3(0, 1, 0))
      targetQuat.setFromRotationMatrix(tmpLook)
      // Smoothly transition orientation to exact perch orientation during final approach
      const blendLand = THREE.MathUtils.smoothstep(uFlight, 0.82, 1.0)
      targetQuat.slerp(landQuat, blendLand)
      root.quaternion.slerp(targetQuat, 0.12)
    } else {
      // Ride the EXACT same gentle stem sway as the Hero Lily (stemIdx === 0) so feet stay locked to petal!
      const sw = uniforms.uSway.value
      const az = sw * 0.025 * Math.sin(uTime * 0.44)
      const ax = sw * 0.018 * Math.sin(uTime * 0.34 + 1.3)
      const e = new THREE.Euler(ax, 0, az, 'ZYX')
      root.position.copy(LAND_POS).applyEuler(e)
      const swayQ = new THREE.Quaternion().setFromEuler(e)
      root.quaternion.copy(swayQ).multiply(landQuat)
    }

    // Wingbeat physics: energetic ~7.5 Hz flutter in flight -> calm slow basking breath once seated!
    const flapSpeed = landed ? 0.55 : THREE.MathUtils.lerp(7.5, 2.2, THREE.MathUtils.smoothstep(uFlight, 0.82, 1.0))
    const phase = uTime * flapSpeed * Math.PI * 2
    let angle
    if (landed) {
      // Gently opens and folds wings like a real basking butterfly resting on a lily
      const breath = 0.5 + 0.5 * Math.sin(uTime * 1.15)
      angle = THREE.MathUtils.lerp(0.28, 0.92, Math.pow(breath, 1.4))
    } else {
      angle = 0.25 + Math.sin(phase) * 0.95
    }
    if (leftWingRef.current) leftWingRef.current.rotation.z = -angle
    if (rightWingRef.current) rightWingRef.current.rotation.z = angle

    // Update golden fairy-dust trail behind flight path
    const ts = trailState.current
    for (let i = 0; i < TRAIL_COUNT; i++) ts.ages[i] += dt
    if (!landed && appear > 0.2) {
      ts.accum += dt
      if (ts.accum > 0.045) {
        ts.accum = 0
        const idx = ts.cursor
        ts.positions[idx * 3] = root.position.x + (Math.random() - 0.5) * 0.14
        ts.positions[idx * 3 + 1] = root.position.y + (Math.random() - 0.5) * 0.14
        ts.positions[idx * 3 + 2] = root.position.z + (Math.random() - 0.5) * 0.14
        ts.ages[idx] = 0
        ts.cursor = (idx + 1) % TRAIL_COUNT
      }
    }
    trailGeo.attributes.position.array.set(ts.positions)
    trailGeo.attributes.position.needsUpdate = true
    trailGeo.attributes.age.array.set(ts.ages)
    trailGeo.attributes.age.needsUpdate = true
  })

  return (
    <>
      <group ref={rootRef} scale={0.56} visible={false} renderOrder={4}>
        {/* Left & Right sculpted wings (hinged along the body Z axis to flap smoothly up/down) */}
        <group ref={rightWingRef} position={[0.02, 0.015, 0]}>
          <mesh geometry={wingGeo} material={wingMat} rotation={[-Math.PI / 2, 0, 0]} />
        </group>
        <group ref={leftWingRef} position={[-0.02, 0.015, 0]}>
          <mesh geometry={wingGeo} material={wingMat} rotation={[-Math.PI / 2, 0, 0]} scale={[-1, 1, 1]} />
        </group>

        {/* Delicate velvet-plum & gold body */}
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <capsuleGeometry args={[0.042, 0.46, 6, 12]} />
          <meshStandardMaterial color="#2a111c" roughness={0.45} metalness={0.35} emissive="#7a3e10" emissiveIntensity={0.25} />
        </mesh>
        {/* Head */}
        <mesh position={[0, 0, -0.28]}>
          <sphereGeometry args={[0.055, 10, 10]} />
          <meshStandardMaterial color="#2a111c" roughness={0.4} metalness={0.4} emissive="#9e5a16" emissiveIntensity={0.3} />
        </mesh>
        {/* Antennae with glowing golden tips */}
        {[-1, 1].map((side) => (
          <group key={side} position={[side * 0.028, 0.025, -0.31]} rotation={[0.42, -side * 0.28, -side * 0.18]}>
            <mesh position={[0, 0.15, -0.06]} rotation={[-0.45, 0, 0]}>
              <cylinderGeometry args={[0.006, 0.009, 0.32, 6]} />
              <meshBasicMaterial color="#e8b878" />
            </mesh>
            <mesh position={[0, 0.28, -0.14]}>
              <sphereGeometry args={[0.018, 8, 8]} />
              <meshBasicMaterial color="#ffe085" toneMapped={false} />
            </mesh>
          </group>
        ))}
      </group>
      <points ref={trailRef} geometry={trailGeo} material={trailMat} frustumCulled={false} renderOrder={3} />
    </>
  )
}
