import { useMemo } from 'react'
import * as THREE from 'three'
import { MeshReflectorMaterial } from '@react-three/drei'

function useNoiseTexture() {
  return useMemo(() => {
    const s = 128, c = document.createElement('canvas')
    c.width = c.height = s
    const g = c.getContext('2d'), img = g.createImageData(s, s)
    for (let i = 0; i < s * s; i++) {
      const v = 110 + Math.random() * 40
      img.data.set([v, v, v, 255], i * 4)
    }
    g.putImageData(img, 0, 0)
    const t = new THREE.CanvasTexture(c)
    t.wrapS = t.wrapT = THREE.RepeatWrapping
    t.repeat.set(6, 6)
    return t
  }, [])
}

function useShadowTexture() {
  return useMemo(() => {
    const c = document.createElement('canvas')
    c.width = c.height = 256
    const g = c.getContext('2d')
    const grd = g.createRadialGradient(128, 128, 0, 128, 128, 128)
    grd.addColorStop(0, 'rgba(0,0,0,0.88)')
    grd.addColorStop(0.35, 'rgba(0,0,0,0.45)')
    grd.addColorStop(1, 'rgba(0,0,0,0)')
    g.fillStyle = grd
    g.fillRect(0, 0, 256, 256)
    return new THREE.CanvasTexture(c)
  }, [])
}

/** Delicate expanding concentric water-ripple rings on the black glass mirror around the bouquet base. */
function WaterRipples({ uniforms }) {
  const mat = useMemo(() => new THREE.ShaderMaterial({
    uniforms: { uTime: uniforms.uTime, uDust: uniforms.uDust },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime, uDust;
      varying vec2 vUv;
      void main() {
        vec2 p = (vUv - 0.5) * 2.0;
        float r = length(p);
        if (r > 1.0) discard;
        // 3 slow staggered expanding rings
        float rings = 0.0;
        for (int i = 0; i < 3; i++) {
          float fi = float(i);
          float ph = fract(uTime * 0.14 + fi * 0.333);
          float radius = 0.06 + ph * 0.88;
          float d = abs(r - radius);
          float ring = exp(-d * d * 2400.0) * (1.0 - ph) * smoothstep(0.0, 0.12, ph);
          rings += ring;
        }
        float fade = smoothstep(1.0, 0.55, r) * uDust * 0.24;
        vec3 col = mix(vec3(0.95, 0.52, 0.72), vec3(1.0, 0.84, 0.52), smoothstep(0.0, 0.6, 1.0 - r));
        gl_FragColor = vec4(col * rings * fade, 1.0);
      }
    `,
  }), [uniforms])

  return (
    <mesh rotation-x={-Math.PI / 2} position={[0, 0.008, 0]} renderOrder={1} material={mat}>
      <planeGeometry args={[12, 12]} />
    </mesh>
  )
}

/** Glossy obsidian-plum planar mirror with subtle concentric water ripples and soft contact shadows. */
export default function ReflectiveFloor({ uniforms, resolution = 1024 }) {
  const noise = useNoiseTexture()
  const shadow = useShadowTexture()
  return (
    <group>
      <mesh rotation-x={-Math.PI / 2} position-y={0}>
        <planeGeometry args={[400, 400]} />
        <MeshReflectorMaterial
          resolution={resolution}
          blur={resolution < 768 ? [60, 18] : [110, 28]}
          mixBlur={0.18}
          mixStrength={74}
          mixContrast={1.08}
          mirror={0.985}
          depthScale={0.28}
          minDepthThreshold={0.3}
          maxDepthThreshold={1.7}
          distortion={0.032}
          distortionMap={noise}
          color="#130c18"
          metalness={0.05}
          roughness={0.68}
        />
      </mesh>
      <WaterRipples uniforms={uniforms} />
      <mesh rotation-x={-Math.PI / 2} position={[0, 0.004, 0]} renderOrder={0}>
        <planeGeometry args={[2.2, 2.2]} />
        <meshBasicMaterial map={shadow} transparent depthWrite={false} toneMapped={false} />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} position={[0.05, 0.003, 0.1]} renderOrder={0}>
        <planeGeometry args={[10, 10]} />
        <meshBasicMaterial map={shadow} transparent opacity={0.45} depthWrite={false} toneMapped={false} />
      </mesh>
    </group>
  )
}
