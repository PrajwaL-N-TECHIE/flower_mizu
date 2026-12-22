import { useMemo } from 'react'
import * as THREE from 'three'

/**
 * Two-tier atmospheric light motes (never words):
 *  - ambient: slow floating rose-pearl & champagne dust across the obsidian stage
 *  - pollen: warm amber-gold pollen motes drifting softly upward from the blooming lily heart
 */
export default function ParticleSystem({ uniforms, headBase, count = 820, pollenCount = 160 }) {
  const [ambientGeo, ambientMat] = useMemo(() => {
    const pos = new Float32Array(count * 3), seed = new Float32Array(count)
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2
      const r = 1.8 + Math.pow(Math.random(), 0.72) * 16.5
      pos.set([Math.cos(a) * r, Math.random() * 14, Math.sin(a) * r], i * 3)
      seed[i] = Math.random()
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    g.setAttribute('seed', new THREE.BufferAttribute(seed, 1))
    const m = new THREE.ShaderMaterial({
      uniforms: { uTime: uniforms.uTime, uDust: uniforms.uDust, uPx: { value: Math.min(window.devicePixelRatio, 2) } },
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: /* glsl */ `
        attribute float seed; uniform float uTime, uDust, uPx; varying float vA; varying float vS;
        void main() {
          vec3 p = position;
          p.y = mod(p.y + uTime * (0.045 + seed * 0.085), 14.0);
          p.x += sin(uTime * 0.19 + seed * 40.0) * 0.38;
          p.z += cos(uTime * 0.16 + seed * 23.0) * 0.38;
          vec4 mv = viewMatrix * vec4(p, 1.0);
          gl_PointSize = (1.1 + seed * 2.8) * uPx * (9.5 / max(1.0, -mv.z));
          vA = uDust * (0.22 + 0.78 * pow(0.5 + 0.5 * sin(uTime * (0.65 + seed * 0.9) + seed * 60.0), 2.2)) * smoothstep(0.0, 1.2, p.y);
          vS = seed;
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: /* glsl */ `
        varying float vA; varying float vS;
        void main() {
          float d = length(gl_PointCoord - 0.5);
          float a = smoothstep(0.5, 0.0, d);
          a = a * a * vA * 0.52;
          vec3 c = mix(vec3(0.95, 0.62, 0.80), vec3(1.0, 0.84, 0.52), smoothstep(0.25, 0.9, vS));
          gl_FragColor = vec4(c * a, 1.0);
        }`,
    })
    return [g, m]
  }, [count, uniforms])

  const [pollenGeo, pollenMat] = useMemo(() => {
    const pos = new Float32Array(pollenCount * 3), seed = new Float32Array(pollenCount)
    for (let i = 0; i < pollenCount; i++) {
      const a = Math.random() * Math.PI * 2
      const r = 0.25 + Math.pow(Math.random(), 0.65) * 3.1
      const y = (Math.random() - 0.15) * 3.4
      pos.set([headBase.x + Math.cos(a) * r, headBase.y + y, headBase.z + Math.sin(a) * r], i * 3)
      seed[i] = Math.random()
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    g.setAttribute('seed', new THREE.BufferAttribute(seed, 1))
    const m = new THREE.ShaderMaterial({
      uniforms: { uTime: uniforms.uTime, uBloom: uniforms.uBloom, uPx: { value: Math.min(window.devicePixelRatio, 2) } },
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: /* glsl */ `
        attribute float seed; uniform float uTime, uBloom, uPx; varying float vA;
        void main() {
          vec3 p = position;
          float life = fract(seed + uTime * (0.04 + seed * 0.045));
          float ang = uTime * (0.14 + seed * 0.12) + seed * 6.2831;
          p.x += sin(ang) * (0.25 + seed * 0.55);
          p.z += cos(ang * 0.9) * (0.25 + seed * 0.55);
          p.y += life * 2.6;
          vec4 mv = viewMatrix * vec4(p, 1.0);
          gl_PointSize = (1.8 + seed * 3.8) * uPx * (8.5 / max(1.0, -mv.z));
          float env = smoothstep(0.0, 0.22, life) * smoothstep(1.0, 0.68, life);
          float show = smoothstep(0.28, 0.85, uBloom);
          vA = show * env * (0.45 + 0.55 * sin(uTime * 2.4 + seed * 50.0));
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: /* glsl */ `
        varying float vA;
        void main() {
          float d = length(gl_PointCoord - 0.5);
          float core = smoothstep(0.22, 0.0, d);
          float halo = smoothstep(0.5, 0.0, d);
          vec3 c = mix(vec3(1.0, 0.62, 0.18), vec3(1.0, 0.92, 0.62), core);
          gl_FragColor = vec4(c * (halo * 0.38 + core * 0.62) * vA * 0.72, 1.0);
        }`,
    })
    return [g, m]
  }, [pollenCount, uniforms, headBase])

  return (
    <group>
      <points geometry={ambientGeo} material={ambientMat} frustumCulled={false} />
      <points geometry={pollenGeo} material={pollenMat} frustumCulled={false} />
    </group>
  )
}
