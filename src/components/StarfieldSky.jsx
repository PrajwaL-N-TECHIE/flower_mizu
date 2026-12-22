import { useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useFrame } from '@react-three/fiber'

/**
 * Sparse, serene midnight starfield + a delicate occasional shooting star behind the portrait.
 * Fills the upper obsidian-plum sky on both desktop and tall iPhone 14 portrait screens with
 * warm champagne & faint rose-pearl specks at near-zero GPU cost.
 */
export default function StarfieldSky({ uniforms, isMobile = false }) {
  const starCount = isMobile ? 220 : 380

  const [starGeo, starMat] = useMemo(() => {
    const pos = new Float32Array(starCount * 3)
    const seed = new Float32Array(starCount)
    let s = 918273
    const rnd = () => {
      s = (s + 0x6d2b79f5) | 0
      let t = Math.imul(s ^ (s >>> 15), 1 | s)
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296
    }

    // Spread widely across a far celestial dome around the scene, concentrated softly upward
    for (let i = 0; i < starCount; i++) {
      const theta = rnd() * Math.PI * 2
      const elev = 0.08 + Math.pow(rnd(), 0.72) * 1.18 // keep cleanly above the mirror horizon
      const dist = 34 + rnd() * 34
      pos[i * 3] = Math.cos(elev) * Math.sin(theta) * dist
      pos[i * 3 + 1] = 2.0 + Math.sin(elev) * dist * 0.75
      pos[i * 3 + 2] = Math.cos(elev) * Math.cos(theta) * dist
      seed[i] = rnd()
    }

    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    g.setAttribute('seed', new THREE.BufferAttribute(seed, 1))

    const m = new THREE.ShaderMaterial({
      uniforms: {
        uTime: uniforms.uTime,
        uDust: uniforms.uDust,
        uPx: { value: Math.min(window.devicePixelRatio || 1, isMobile ? 1.75 : 2) },
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: /* glsl */ `
        attribute float seed;
        uniform float uTime, uDust, uPx;
        varying float vTwinkle, vWarm;
        void main() {
          vec4 mv = viewMatrix * vec4(position, 1.0);
          float speed = 0.55 + seed * 1.35;
          float tw = 0.35 + 0.65 * pow(0.5 + 0.5 * sin(uTime * speed + seed * 47.0), 3.0);
          float size = (seed > 0.90 ? 2.4 : 0.9 + seed * 1.25);
          gl_PointSize = size * uPx * (28.0 / max(12.0, -mv.z));
          vTwinkle = tw * (0.28 + 0.72 * uDust);
          vWarm = seed;
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: /* glsl */ `
        varying float vTwinkle, vWarm;
        void main() {
          vec2 uv = gl_PointCoord - 0.5;
          float d = length(uv);
          if (d > 0.5) discard;
          float core = smoothstep(0.20, 0.0, d);
          float halo = pow(smoothstep(0.5, 0.0, d), 2.2);
          // Champagne-gold, pearl-ivory, and rare whisper-rose stars
          vec3 c = vWarm < 0.35
            ? vec3(1.0, 0.88, 0.66)
            : (vWarm < 0.82 ? vec3(1.0, 0.96, 0.94) : vec3(1.0, 0.72, 0.84));
          float a = (core * 0.85 + halo * 0.35) * vTwinkle * 0.65;
          gl_FragColor = vec4(c * a, 1.0);
        }
      `,
    })
    return [g, m]
  }, [starCount, uniforms, isMobile])

  // Occasional shooting star arcing delicately across the high sky behind the portrait (facing az ≈ 222°)
  const meteorRef = useRef()
  const meteorMat = useMemo(() => new THREE.ShaderMaterial({
    uniforms: { uAlpha: { value: 0 } },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uAlpha;
      varying vec2 vUv;
      void main() {
        // Tapered warm ivory-gold meteor streak (head at x = 1.0, fading tail to x = 0.0)
        float along = smoothstep(0.0, 0.92, vUv.x) * smoothstep(1.0, 0.93, vUv.x);
        float across = exp(-pow((vUv.y - 0.5) * 4.5, 2.0));
        float head = exp(-pow((vUv.x - 0.94) * 16.0, 2.0)) * exp(-pow((vUv.y - 0.5) * 3.0, 2.0));
        vec3 col = mix(vec3(0.95, 0.62, 0.78), vec3(1.0, 0.95, 0.78), smoothstep(0.2, 0.95, vUv.x));
        float a = (along * across * 0.72 + head * 1.15) * uAlpha;
        if (a < 0.005) discard;
        gl_FragColor = vec4(col * a, 1.0);
      }
    `,
  }), [])

  useFrame(() => {
    const m = meteorRef.current
    if (!m) return
    const cycle = uniforms.uTime.value % 13.0
    const active = cycle >= 2.2 && cycle <= 3.7 && uniforms.uDust.value > 0.35
    if (!active) {
      meteorMat.uniforms.uAlpha.value = 0
      return
    }
    const p = (cycle - 2.2) / 1.5
    const fade = Math.sin(p * Math.PI) * 0.85
    meteorMat.uniforms.uAlpha.value = fade
    // Sweep gracefully across the upper sky behind the portrait from upper-left to mid-right
    const span = (p - 0.5) * 26
    // Portrait sky plane faces az = 222° -> right vector (cos 222, 0, -sin 222) = (-0.743, 0, 0.669)
    const bx = 14.0, by = 22.0, bz = 15.5
    m.position.set(bx - span * 0.743, by - span * 0.24, bz + span * 0.669)
  })

  return (
    <group>
      <points geometry={starGeo} material={starMat} frustumCulled={false} renderOrder={-2} />
      <mesh
        ref={meteorRef}
        rotation={[0, (222 * Math.PI) / 180, -0.24]}
        material={meteorMat}
        frustumCulled={false}
        renderOrder={-1}
      >
        <planeGeometry args={[6.4, 0.28]} />
      </mesh>
    </group>
  )
}
