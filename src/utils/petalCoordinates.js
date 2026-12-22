// Invisible positioning guides for an asymmetric bouquet of 3 blooming Oriental / Stargazer Lilies
// plus 1 unopened secondary lily bud on a curving pedicel — drawn 100% with 118-language sentences.
import * as THREE from 'three'
import { v3, COMP, rng32, Picker, lerpColor, layLine, pack } from './typographyPlacement'

const DEG = Math.PI / 180
const clamp = THREE.MathUtils.clamp
const smooth = THREE.MathUtils.smoothstep

const PAL = {
  // 60/30/10 gallery color ratio matched to the candlelight portrait:
  //   60% obsidian-plum stage · 30% pearl-ivory tepals & jewel-emerald foliage · 10% ruby-magenta heart & molten amber-gold anthers
  tepalCenter: [[0, '#2a6b40'], [0.10, '#85c97a'], [0.20, '#ecf4dc'], [0.34, '#c41658'], [0.58, '#e84384'], [0.80, '#f7adc9'], [1, '#fff8fb']],
  tepalMargin: [[0, '#3a7d4a'], [0.10, '#c8e4b0'], [0.22, '#fff7fa'], [0.64, '#ffedf3'], [1, '#ffffff']],
  tepalBack: [[0, '#235838'], [0.18, '#b6d2ae'], [0.38, '#d478a2'], [0.72, '#f5d2e2'], [1, '#fff4f9']],
  midrib: [[0, '#1e5434'], [0.14, '#6ab364'], [0.35, '#a80c4a'], [0.68, '#d93074'], [1, '#fff0f6']],
  edge: [[0, '#6aa972'], [0.15, '#fff4f8'], [0.6, '#ffebf2'], [1, '#ffffff']],
  speckle: ['#5e0428', '#800838', '#44021a'],
  filament: [[0, '#3e8458'], [0.26, '#c8e4c2'], [0.66, '#fff5f2'], [1, '#f7bfd0']],
  anther: [[0, '#9b2c04'], [0.30, '#e86910'], [0.68, '#ffbe2e'], [1, '#ffe885']],
  style: [[0, '#276846'], [0.45, '#72b886'], [0.82, '#d6ead2'], [1, '#faeaf0']],
  stigma: [[0, '#4d9266'], [0.52, '#c8e2be'], [1, '#fff0f5']],
  receptacle: [[0, '#0d3d2f'], [0.55, '#257051'], [1, '#68b07f']],
  stem: [[0, '#092e24'], [0.5, '#186649'], [1, '#4ea076']],
  leaf: [[0, '#0a3327'], [0.42, '#1d7152'], [0.80, '#58a880'], [1, '#b7e3c6']],
  // Blush-ivory nuance tint for the sister & lower lilies to give natural depth across the bouquet
  blushTint: new THREE.Color('#ffdce8'),
  ivoryTint: new THREE.Color('#fff1dc'),
  crimsonTint: new THREE.Color('#b81858'),
}

// 4 stem guides: [0] Hero tall lily, [1] Sister right lily, [2] Lower left lily, [3] Unopened secondary bud pedicel
export const STEMS = [
  {
    P0: v3(0, 0, 0),
    P1: v3(0.45, 2.0, 0.25),
    P2: v3(-0.35, 4.15, -0.22),
    P3: v3(-0.08, 5.75, -0.10),
  },
  {
    P0: v3(0.14, 0, 0.08),
    P1: v3(1.15, 1.65, 0.42),
    P2: v3(2.30, 3.20, 0.15),
    P3: v3(2.75, 4.55, -0.25),
  },
  {
    P0: v3(-0.14, 0, 0.08),
    P1: v3(-1.05, 1.35, 0.35),
    P2: v3(-2.15, 2.65, -0.15),
    P3: v3(-2.60, 3.85, -0.45),
  },
  {
    P0: v3(0.05, 0, 0.02),
    P1: v3(0.55, 2.30, 0.05),
    P2: v3(1.55, 4.75, -0.35),
    P3: v3(2.25, 6.65, -0.65),
  },
]

// Primary stem alias for backwards compatibility
export const STEM = STEMS[0]

// Pack stemId (0..3) in integer part and breathing/petal phase (0..0.98) in fractional part of iMeta.w
const metaAux = (stemIdx, phase) => stemIdx + clamp(phase, 0, 0.98)

export function buildFlower(entries, { seed = 17, density = 1 } = {}) {
  const rnd = rng32(seed)
  const ctx = { rnd, picker: new Picker(entries, rnd), out: [] }
  const ds = Math.sqrt(density)

  const stemCurves = STEMS.map((s) => new THREE.CubicBezierCurve3(s.P0, s.P1, s.P2, s.P3))
  const headBases = STEMS.map((s) => s.P3.clone())

  function addStemAndLeaves(stemIdx, { rBase, leafCount, leafScale, leafMinT, leafMaxT, twistDir, delayShift }) {
    const curve = stemCurves[stemIdx]
    const SEG = 220
    const frames = { normals: [], binormals: [] }
    let Nn = v3(1, 0, 0)
    for (let i = 0; i <= SEG; i++) {
      const T = curve.getTangent(i / SEG).normalize()
      Nn = Nn.clone().addScaledVector(T, -Nn.dot(T)).normalize()
      frames.normals.push(Nn)
      frames.binormals.push(T.clone().cross(Nn).normalize())
    }
    const stemR = (t) => rBase * (0.68 + 0.36 * Math.pow(1 - t, 1.4) + 0.44 * Math.pow(1 - smooth(t, 0, 0.05), 2) + 0.34 * Math.pow(smooth(t, 0.9, 1), 2))
    const stemS = (rScale) => (t, ang) => {
      const tt = clamp(t, 0, 1)
      const C = curve.getPoint(tt)
      const i = Math.round(tt * SEG)
      const r = stemR(tt) * rScale
      return C.addScaledVector(frames.normals[i], Math.cos(ang) * r).addScaledVector(frames.binormals[i], Math.sin(ang) * r)
    }

    const nStrands = Math.max(5, Math.round((stemIdx === 0 ? 11 : 7) * ds))
    const S = stemS(1)
    for (let s = 0; s < nStrands; s++) {
      const a0 = (s / nStrands) * Math.PI * 2 + rnd() * 0.2
      layLine(ctx, {
        S, line: (t) => [t, a0 + twistDir * 1.55 * Math.PI * 2 * t],
        t0: 0.004, t1: 0.996, hScale: () => (stemIdx === 0 ? 0.044 : 0.036), gap: 0.08,
        decorate: (w) => {
          const c = lerpColor(PAL.stem, w.tc + (rnd() - 0.5) * 0.16).multiplyScalar(0.95 + 0.14 * smooth(w.tc, 0.85, 1))
          Object.assign(w, {
            comp: COMP.STEM, color: c, delay: clamp(w.tc * 0.88 + delayShift, 0, 1),
            hinge: w.pose[1].P.clone(), sway: clamp(w.pose[1].P.y / 6.0, 0, 1.3),
            aux: metaAux(stemIdx, rnd() * 0.9),
          })
        },
      })
    }

    // Spiraled lance-shaped leaves
    for (let li = 0; li < leafCount; li++) {
      const f = leafCount > 1 ? li / (leafCount - 1) : 0.5
      const t = leafMinT + f * (leafMaxT - leafMinT)
      const az = (li * 137.508 + stemIdx * 63 + 18) * DEG
      const L = (2.55 - f * 1.05 + (rnd() - 0.5) * 0.2) * leafScale
      const W = (0.26 - f * 0.08 + (rnd() - 0.5) * 0.02) * leafScale
      const elev0 = 84 - f * 4
      const elev1 = 56 - f * 10 + (rnd() - 0.5) * 10
      const droop0 = 6
      const droop1 = 56 + (1 - f) * 24 + (rnd() - 0.5) * 10
      const twist = (li % 2 ? 1 : -1) * (0.26 + rnd() * 0.18)

      const base = curve.getPoint(t)
      const D = v3(Math.cos(az), 0, Math.sin(az))
      base.addScaledVector(D, stemR(t) * 0.72)
      const up = v3(0, 1, 0), Lt = D.clone().cross(up).normalize()
      const N = 48
      const mid = [[elev0, droop0], [elev1, droop1]].map(([ev, dr]) => {
        const arr = []
        let x = 0, y = 0
        for (let i = 0; i <= N; i++) {
          const u = i / N
          const e = (ev - dr * Math.pow(u, 1.35)) * DEG
          arr.push([x, y, e])
          x += (Math.cos(e) * L) / N
          y += (Math.sin(e) * L) / N
        }
        return arr
      })
      const lanceShape = (u) => {
        const uu = clamp(u, 0, 1)
        return Math.pow(Math.max(0, Math.sin(Math.PI * Math.pow(uu, 0.76))), 0.9) * (0.22 + 0.78 * Math.min(1, uu * 4.5))
      }
      const lS = (u, v, pose) => {
        const fc = clamp(u, 0, 1) * N, i = Math.min(N - 1, Math.floor(fc)), k = fc - i
        const A = mid[pose][i], B = mid[pose][i + 1]
        const x = A[0] + (B[0] - A[0]) * k, y = A[1] + (B[1] - A[1]) * k, e = A[2] + (B[2] - A[2]) * k
        const nUp = D.clone().multiplyScalar(-Math.sin(e)).addScaledVector(up, Math.cos(e))
        const tw = twist * u
        const lat = Lt.clone().multiplyScalar(Math.cos(tw)).addScaledVector(nUp, Math.sin(tw))
        const nn = Lt.clone().multiplyScalar(-Math.sin(tw)).addScaledVector(nUp, Math.cos(tw))
        const w = W * lanceShape(u) * (pose === 0 ? 0.55 : 1)
        const keel = (pose === 0 ? 0.85 : 0.42) * Math.abs(v) * w
        const wave = 0.045 * W * Math.sin(u * 9 + li * 1.4) * v * v
        return base.clone().addScaledVector(D, x).addScaledVector(up, y).addScaledVector(lat, v * w).addScaledVector(nn, keel + wave)
      }
      const hinge = lS(0, 0, 1)
      const deco = (kind) => (w) => {
        const [u, v] = w.ab
        const tone = kind === 'rib' ? 0.94 : kind === 'edge' ? 0.88 : 0.22 + 0.52 * u + 0.22 * Math.abs(v)
        const c = lerpColor(PAL.leaf, clamp(tone + (rnd() - 0.5) * 0.1, 0, 1))
        if (kind === 'rib') c.multiplyScalar(1.12)
        Object.assign(w, {
          comp: COMP.LEAF, color: c, hinge, sway: clamp(hinge.y / 6.0, 0, 1.3),
          delay: clamp(delayShift + f * 0.44 + u * 0.34 + Math.abs(v) * 0.08 + rnd() * 0.04, 0, 1),
          open: clamp(delayShift * 0.5 + f * 0.48, 0, 0.95),
          aux: metaAux(stemIdx, li * 0.13),
        })
      }
      layLine(ctx, { S: lS, line: (u) => [u, 0], t0: 0.015, t1: 0.98, hScale: (u) => 0.026 * leafScale + 0.015 * Math.sin(Math.PI * u), gap: 0.08, decorate: deco('rib') })
      const rows = Math.max(3, Math.round(4.5 * ds))
      for (const side of [-1, 1]) {
        for (let r = 1; r <= rows; r++) {
          const vr = side * ((r - 0.35) / rows)
          const vNext = side * ((r + 0.65) / rows)
          layLine(ctx, {
            S: lS, line: (u) => [u, vr], next: (u) => [u, vNext],
            t0: 0.025, t1: 0.975, fill: 1.5, minH: 0.011, maxH: 0.052, gap: 0.08, decorate: deco('blade'),
          })
        }
        layLine(ctx, { S: lS, line: (u) => [u, side * 0.985], t0: 0.015, t1: 0.985, hScale: () => 0.028 * leafScale, gap: 0.06, decorate: deco('edge') })
      }
    }
  }

  function addLilyHead(stemIdx, { scale = 1, axisVec, openOffset = 0, delayBase = 0, tint = null, tintAmt = 0, sealedBud = false }) {
    const headBase = headBases[stemIdx]
    const axis = axisVec.clone().normalize()
    const headQ = new THREE.Quaternion().setFromUnitVectors(v3(0, 1, 0), axis)
    const headM = new THREE.Matrix4().compose(headBase, headQ, v3(scale, scale, scale))
    const toWorld = (p) => p.applyMatrix4(headM)

    // Green receptacle torus collar
    {
      const S = (u, ang) => {
        const r = 0.105 + 0.21 * Math.pow(u, 0.72)
        const y = -0.36 + 0.44 * u
        return toWorld(v3(Math.cos(ang) * r, y, Math.sin(ang) * r))
      }
      const nLines = Math.max(6, Math.round(9 * ds))
      for (let s = 0; s < nLines; s++) {
        const a0 = (s / nLines) * Math.PI * 2
        layLine(ctx, {
          S, line: (u) => [u, a0 + u * 0.6],
          t0: 0.02, t1: 0.98, hScale: () => 0.026 * scale, gap: 0.06,
          decorate: (w) => {
            const c = lerpColor(PAL.receptacle, w.tc + (rnd() - 0.5) * 0.14)
            Object.assign(w, {
              comp: COMP.CENTRE, color: c, hinge: w.pose[1].P.clone(),
              delay: clamp(delayBase + 0.06 + w.tc * 0.08, 0, 1), sway: 1, aux: metaAux(stemIdx, 0.1),
            })
          },
        })
      }
    }

    const tepalShape = (u) => {
      const uu = clamp(u, 0, 1)
      const claw = 0.16 + 0.84 * smooth(uu, 0.0, 0.34)
      const tip = Math.pow(Math.max(0, 1 - Math.pow(Math.max(0, (uu - 0.36) / 0.64), 1.48)), 0.82)
      const bulge = Math.pow(Math.max(0, Math.sin(Math.PI * Math.pow(uu, 0.72))), 0.65)
      return clamp(claw * (0.30 * bulge + 0.80 * tip) * (uu > 0.95 ? (1 - uu) / 0.05 * 0.45 + 0.55 : 1), 0.02, 1.02)
    }

    function makeTepalGuide(P) {
      const N = 64
      const er = v3(Math.cos(P.theta), 0, Math.sin(P.theta))
      const up = v3(0, 1, 0)
      const cl = [0, 1].map((pose) => {
        const phi = P.phi[pose] * DEG
        const bend = P.bend[pose] * DEG
        const arr = []
        let rho = 0, y = 0
        for (let k = 0; k <= N; k++) {
          const u = k / N
          const a = phi + bend * Math.pow(u, P.curvePow[pose])
          arr.push([rho, y, a])
          rho += (Math.sin(a) * P.L) / N
          y += (Math.cos(a) * P.L) / N
        }
        return arr
      })

      return (u, v, pose) => {
        const uu = clamp(u, 0, 1)
        const f = uu * N, k = Math.min(N - 1, Math.floor(f)), q = f - k
        const A = cl[pose][k], B = cl[pose][k + 1]
        const rho = P.r0 + A[0] + (B[0] - A[0]) * q
        const y = A[1] + (B[1] - A[1]) * q
        const a = A[2] + (B[2] - A[2]) * q

        const w = P.W * tepalShape(uu) * (pose === 0 || sealedBud ? 0.74 : 1.0)
        const s = v * w
        const Rw = Math.max(rho, 0.14) / Math.max(P.wrap[pose], 0.04)
        const al = clamp(s / Rw, -1.65, 1.65)
        const center = er.clone().multiplyScalar(rho - Rw)
        const ea = v3(Math.cos(P.theta + al), 0, Math.sin(P.theta + al))
        const nIn = ea.clone().multiplyScalar(-Math.cos(a)).addScaledVector(up, Math.sin(a))

        const midGroove = -P.groove[pose] * w * Math.exp(-v * v * 10) * (1 - 0.5 * uu)
        const cup = P.cup[pose] * w * v * v * (0.3 + 0.7 * (1 - smooth(uu, 0.62, 1.0)))
        const edgeArch = -P.edgeDrop[pose] * w * Math.pow(Math.abs(v), 2.4) * smooth(uu, 0.28, 0.95)
        const ruffle = P.ruffle[pose] * w * Math.sin(uu * 15 + v * 3.5 + P.seed) * Math.pow(Math.abs(v), 1.8) * smooth(uu, 0.22, 0.92)
        const twist = P.twist[pose] * s * Math.sin(uu * Math.PI) * 0.15

        return toWorld(
          center.addScaledVector(ea, Rw).addScaledVector(up, y + P.lift + twist)
            .addScaledVector(nIn, midGroove + cup + edgeArch + ruffle)
        )
      }
    }

    function drawTepal(P, isInner, dBase, openDelay, petalPhase) {
      const S = makeTepalGuide(P)
      const hinge = S(0, 0, 1)
      const K = Math.round(clamp((2 * P.W) / ((sealedBud ? 0.11 : 0.088) / ds), sealedBud ? 10 : 18, sealedBud ? 18 : 34))
      const sheets = sealedBud ? [0] : [0, 1]

      const tepalColor = (u, v, isBack, isMidrib, isEdge) => {
        let c
        const av = Math.abs(v)
        if (isEdge) c = lerpColor(PAL.edge, u).multiplyScalar(isInner ? 1.06 : 1.0)
        else if (isMidrib) c = lerpColor(PAL.midrib, u).multiplyScalar(isBack ? 0.78 : 1.1)
        else {
          const cCenter = lerpColor(isBack ? PAL.tepalBack : PAL.tepalCenter, u)
          const cMargin = lerpColor(isBack ? PAL.tepalBack : PAL.tepalMargin, u)
          c = cCenter.lerp(cMargin, smooth(av, isInner ? 0.20 : 0.16, isInner ? 0.78 : 0.70))
          if (!isBack && u > 0.16 && u < 0.56 && av < 0.50 && rnd() < 0.18) {
            c.lerp(new THREE.Color(PAL.speckle[Math.floor(rnd() * PAL.speckle.length)]), 0.68 + rnd() * 0.25)
          }
          c.multiplyScalar((isBack ? 0.76 : 1.04) * (0.94 + rnd() * 0.12))
        }
        if (tint && tintAmt > 0) c.lerp(tint, tintAmt)
        return c
      }

      for (const sheet of sheets) {
        const off = sheet ? -0.026 : 0
        const Ss = sheet
          ? (u, v, pose) => {
              const p = S(u, v, pose)
              const du = S(u + 1e-3, v, pose).sub(S(u - 1e-3, v, pose))
              const dv = S(u, v + 1e-3, pose).sub(S(u, v - 1e-3, pose))
              const n = du.cross(dv).normalize()
              return p.addScaledVector(n, off)
            }
          : S

        for (let j = 0; j < K; j++) {
          const v0 = -1 + ((j + 0.5 + sheet * 0.42) * 2) / K
          if (Math.abs(v0) > 0.96) continue
          layLine(ctx, {
            S: Ss, line: (t) => [t, v0], next: (t) => [t, v0 + 2 / K],
            t0: 0.02, t1: 0.985, fill: 1.5, minH: 0.011, maxH: 0.078 * scale, gap: 0.075,
            decorate: (w) => {
              const [u, v] = w.ab
              const c = tepalColor(u, v, Boolean(sheet), false, false)
              Object.assign(w, {
                comp: COMP.PETAL, color: c, hinge,
                delay: clamp(dBase + u * 0.12 + Math.abs(v) * 0.04 + rnd() * 0.04, 0, 1),
                open: clamp(openDelay, 0, 0.95), sway: 1, aux: metaAux(stemIdx, petalPhase),
              })
            },
          })
        }
      }

      // Cross contour weave on blooming lilies
      if (!sealedBud) {
        const crossCount = Math.round((stemIdx === 0 ? 18 : 11) * ds)
        for (let i = 1; i < crossCount; i++) {
          const u = 0.06 + (i / crossCount) * 0.88
          layLine(ctx, {
            S, line: (t) => [u, t], t0: -0.96, t1: 0.96,
            hScale: () => 0.036 * scale * (0.75 + 0.25 * Math.sin(Math.PI * u)), gap: 0.09,
            decorate: (w) => {
              const c = tepalColor(u, w.tc * 2 - 1, false, false, false).multiplyScalar(0.95)
              Object.assign(w, {
                comp: COMP.PETAL, color: c, hinge,
                delay: clamp(dBase + 0.04 + u * 0.1 + rnd() * 0.04, 0, 1),
                open: clamp(openDelay, 0, 0.95), sway: 1, aux: metaAux(stemIdx, petalPhase),
              })
            },
          })
        }
      }

      // Crisp midrib keel
      layLine(ctx, {
        S, line: (t) => [t, 0], t0: 0.018, t1: 0.988,
        hScale: (t) => 0.034 * scale * (1 - 0.3 * t), gap: 0.06,
        decorate: (w) => {
          const c = tepalColor(w.tc, 0, false, true, false)
          Object.assign(w, {
            comp: COMP.PETAL, color: c, hinge, delay: clamp(dBase + w.tc * 0.1, 0, 1),
            open: clamp(openDelay, 0, 0.95), sway: 1, aux: metaAux(stemIdx, petalPhase),
          })
        },
      })

      // Luminous pearl-ivory silhouette edge chains
      for (const side of [-1, 1]) {
        layLine(ctx, {
          S, line: (t) => [t, side * 0.98], t0: 0.02, t1: 0.992,
          hScale: (t) => 0.032 * scale + 0.014 * Math.sin(Math.PI * t), gap: 0.06,
          decorate: (w) => {
            const c = tepalColor(w.tc, side, false, false, true)
            Object.assign(w, {
              comp: COMP.PETAL, color: c, hinge, delay: clamp(dBase + 0.03 + w.tc * 0.09, 0, 1),
              open: clamp(openDelay, 0, 0.95), sway: 1, aux: metaAux(stemIdx, petalPhase),
            })
          },
        })
      }
    }

    // 3 outer tepals + 3 inner tepals
    for (let i = 0; i < 3; i++) {
      const theta = (i / 3) * Math.PI * 2 + 0.18 + stemIdx * 0.45
      const phiOpen = sealedBud ? 15 : 27 + (rnd() - 0.5) * 4
      const bendOpen = sealedBud ? -22 : 114 + (rnd() - 0.5) * 8
      drawTepal({
        theta, r0: 0.14, L: (sealedBud ? 2.55 : 3.55) + (rnd() - 0.5) * 0.12, W: (sealedBud ? 0.62 : 0.88) + (rnd() - 0.5) * 0.06,
        lift: -0.02, seed: rnd() * 6.28,
        phi: [15, phiOpen], bend: [-23, bendOpen], curvePow: [1.32, sealedBud ? 1.32 : 1.44],
        wrap: [1.28, sealedBud ? 1.25 : 0.07], groove: [0.16, 0.15], cup: [0.80, sealedBud ? 0.78 : 0.28],
        edgeDrop: [0.0, sealedBud ? 0 : 0.16], ruffle: [0.02, sealedBud ? 0.02 : 0.15], twist: [0.0, (i % 2 ? 1 : -1) * 0.22],
      }, false, delayBase + 0.12 + i * 0.04, openOffset + 0.04 + i * 0.05, i / 6)
    }
    for (let i = 0; i < 3; i++) {
      const theta = (i / 3) * Math.PI * 2 + Math.PI / 3 + 0.18 + stemIdx * 0.45
      const phiOpen = sealedBud ? 12 : 20 + (rnd() - 0.5) * 4
      const bendOpen = sealedBud ? -19 : 98 + (rnd() - 0.5) * 8
      drawTepal({
        theta, r0: 0.10, L: (sealedBud ? 2.65 : 3.70) + (rnd() - 0.5) * 0.12, W: (sealedBud ? 0.74 : 1.14) + (rnd() - 0.5) * 0.07,
        lift: 0.06, seed: rnd() * 6.28,
        phi: [12, phiOpen], bend: [-19, bendOpen], curvePow: [1.28, sealedBud ? 1.28 : 1.50],
        wrap: [1.38, sealedBud ? 1.35 : 0.09], groove: [0.18, 0.16], cup: [0.88, sealedBud ? 0.85 : 0.34],
        edgeDrop: [0.0, sealedBud ? 0 : 0.14], ruffle: [0.02, sealedBud ? 0.02 : 0.18], twist: [0.0, (i % 2 ? -1 : 1) * 0.20],
      }, true, delayBase + 0.26 + i * 0.04, openOffset + 0.20 + i * 0.06, (i + 0.5) / 6)
    }

    if (sealedBud) return

    // 6 arching stamens + incandescent molten amber-gold versatile T-shaped anthers
    for (let i = 0; i < 6; i++) {
      const theta = (i / 6) * Math.PI * 2 + Math.PI / 6 + 0.18 + stemIdx * 0.45 + (rnd() - 0.5) * 0.06
      const er = v3(Math.cos(theta), 0, Math.sin(theta))
      const eLat = v3(-Math.sin(theta), 0, Math.cos(theta))
      const up = v3(0, 1, 0)
      const Lf = 2.42 + (i % 2) * 0.16 + (rnd() - 0.5) * 0.08
      const r0 = 0.10

      const curveAt = (u, pose) => {
        const uu = clamp(u, 0, 1)
        const phi = (pose === 0 ? 3.2 : 24 + (i % 2) * 4) * DEG
        const sweep = (pose === 0 ? 0.0 : 0.62) * Math.sin(uu * Math.PI * 0.85) - (pose === 0 ? 0 : 0.28) * Math.pow(uu, 2.5)
        const lScale = pose === 0 ? 0.82 : 1.0
        const rBase = pose === 0 ? 0.06 : r0
        const rad = rBase + Math.sin(phi) * Lf * lScale * uu + (pose === 0 ? 0 : 0.72 * Math.pow(uu, 1.55) * (1 - 0.22 * uu))
        const y = 0.12 + Math.cos(phi) * Lf * lScale * uu * (pose === 0 ? 0.96 : 0.90) + sweep * 0.35
        const wobble = (pose === 0 ? 0 : 0.05) * Math.sin(uu * 4.5 + i)
        return er.clone().multiplyScalar(rad).addScaledVector(up, y).addScaledVector(eLat, wobble)
      }

      const filR = (u) => 0.032 * (1 - 0.42 * u) + 0.015 * Math.pow(1 - u, 3)
      const filS = (u, ang, pose) => {
        const C = curveAt(u, pose)
        const T = curveAt(u + 1e-3, pose).sub(curveAt(u - 1e-3, pose)).normalize()
        const N1 = eLat.clone().addScaledVector(T, -eLat.dot(T)).normalize()
        const N2 = T.clone().cross(N1).normalize()
        return toWorld(C.addScaledVector(N1, Math.cos(ang) * filR(u)).addScaledVector(N2, Math.sin(ang) * filR(u)))
      }
      const filHinge = filS(0, 0, 1)
      const fStrands = Math.max(3, Math.round(4.5 * ds))
      for (let s = 0; s < fStrands; s++) {
        const a0 = (s / fStrands) * Math.PI * 2
        layLine(ctx, {
          S: filS, line: (u) => [u, a0 + u * 1.3],
          t0: 0.01, t1: 0.99, hScale: () => 0.024 * scale, gap: 0.05,
          decorate: (w) => {
            const c = lerpColor(PAL.filament, w.tc)
            Object.assign(w, {
              comp: COMP.PETAL, color: c, hinge: filHinge,
              delay: clamp(delayBase + 0.38 + w.tc * 0.2 + i * 0.02, 0, 1),
              open: clamp(openOffset + 0.24 + i * 0.03, 0, 0.95), sway: 1, aux: metaAux(stemIdx, i / 6),
            })
          },
        })
      }

      // Versatile T-shaped golden-amber anther
      const aLen = 0.62, aRad = 0.075, antherRoll = (rnd() - 0.5) * 0.55
      const antherS = (u, ang, pose) => {
        const tip = curveAt(0.99, pose)
        const ftan = curveAt(1.0, pose).sub(curveAt(0.95, pose)).normalize()
        const dir = pose === 0
          ? ftan.clone().lerp(eLat, 0.22).normalize()
          : eLat.clone().multiplyScalar(Math.cos(antherRoll)).addScaledVector(er, Math.sin(antherRoll) * 0.55).addScaledVector(up, 0.28).normalize()
        const N1 = ftan.clone().addScaledVector(dir, -ftan.dot(dir)).normalize()
        const N2 = dir.clone().cross(N1).normalize()
        const s = (u - 0.5) * aLen
        const r = aRad * Math.pow(Math.max(0.06, Math.sin(Math.PI * clamp(u, 0.02, 0.98))), 0.62)
        return toWorld(tip.clone().addScaledVector(dir, s).addScaledVector(N1, Math.cos(ang) * r).addScaledVector(N2, Math.sin(ang) * r))
      }
      const aStrands = Math.max(6, Math.round(9 * ds))
      for (let s = 0; s < aStrands; s++) {
        const a0 = (s / aStrands) * Math.PI * 2
        layLine(ctx, {
          S: antherS, line: (u) => [u, a0], t0: 0.03, t1: 0.97,
          hScale: () => 0.028 * scale, gap: 0.04,
          decorate: (w) => {
            const c = lerpColor(PAL.anther, 0.22 + 0.78 * rnd()).multiplyScalar(1.28)
            Object.assign(w, {
              comp: COMP.PETAL, color: c, hinge: filHinge,
              delay: clamp(delayBase + 0.58 + i * 0.02 + rnd() * 0.03, 0, 1),
              open: clamp(openOffset + 0.24 + i * 0.03, 0, 0.95), sway: 1, aux: metaAux(stemIdx, i / 6),
            })
          },
        })
      }
    }

    // Central pistil (style + 3-lobed velvet stigma)
    {
      const Lp = 2.88
      const pCurve = (u, pose) => {
        const uu = clamp(u, 0, 1)
        const arch = pose === 0 ? 0.02 : 0.26 * Math.pow(uu, 1.8)
        return v3(arch * -0.45, 0.10 + Lp * uu, arch * 0.85)
      }
      const pS = (u, ang, pose) => {
        const C = pCurve(u, pose)
        const T = pCurve(u + 1e-3, pose).sub(pCurve(u - 1e-3, pose)).normalize()
        const N1 = v3(1, 0, 0).addScaledVector(T, -T.x).normalize()
        const N2 = T.clone().cross(N1).normalize()
        const r = 0.072 * Math.pow(1 - u, 1.8) + 0.040 + 0.028 * Math.pow(smooth(u, 0.82, 1.0), 2)
        return toWorld(C.addScaledVector(N1, Math.cos(ang) * r).addScaledVector(N2, Math.sin(ang) * r))
      }
      const pHinge = pS(0, 0, 1)
      const pStrands = Math.max(4, Math.round(6 * ds))
      for (let s = 0; s < pStrands; s++) {
        const a0 = (s / pStrands) * Math.PI * 2
        layLine(ctx, {
          S: pS, line: (u) => [u, a0 + u * 1.1], t0: 0.01, t1: 0.99,
          hScale: () => 0.026 * scale, gap: 0.05,
          decorate: (w) => {
            const c = lerpColor(PAL.style, w.tc)
            Object.assign(w, {
              comp: COMP.PETAL, color: c, hinge: pHinge,
              delay: clamp(delayBase + 0.42 + w.tc * 0.2, 0, 1),
              open: clamp(openOffset + 0.20, 0, 0.95), sway: 1, aux: metaAux(stemIdx, 0.5),
            })
          },
        })
      }
      for (let lobe = 0; lobe < 3; lobe++) {
        const la = (lobe / 3) * Math.PI * 2
        const lDir = v3(Math.cos(la), 0.35, Math.sin(la)).normalize()
        const lS = (u, ang, pose) => {
          const base = pCurve(1.0, pose)
          const c = base.clone().addScaledVector(lDir, 0.095)
          const r = 0.098 * Math.pow(Math.max(0.08, Math.sin(Math.PI * clamp(u, 0.04, 0.96))), 0.65)
          return toWorld(c.add(v3(Math.cos(ang) * r, (u - 0.5) * 0.17, Math.sin(ang) * r)))
        }
        for (let s = 0; s < 5; s++) {
          const u = 0.14 + (s / 4) * 0.72
          layLine(ctx, {
            S: lS, line: (t) => [u, t], t0: 0, t1: Math.PI * 2,
            hScale: () => 0.024 * scale, gap: 0.05,
            decorate: (w) => {
              const c = lerpColor(PAL.stigma, 0.3 + 0.65 * u).multiplyScalar(1.12)
              Object.assign(w, {
                comp: COMP.PETAL, color: c, hinge: pHinge,
                delay: clamp(delayBase + 0.66 + lobe * 0.03, 0, 1),
                open: clamp(openOffset + 0.20, 0, 0.95), sway: 1, aux: metaAux(stemIdx, 0.5),
              })
            },
          })
        }
      }
    }
  }

  // ---- Build the 3-bloom + 1-bud Stargazer Lily bouquet ----
  addStemAndLeaves(0, { rBase: 0.105, leafCount: 8, leafScale: 1.0, leafMinT: 0.14, leafMaxT: 0.78, twistDir: 1, delayShift: 0.0 })
  addLilyHead(0, { scale: 1.0, axisVec: v3(-0.22, 0.91, -0.35), openOffset: 0.0, delayBase: 0.0 })

  addStemAndLeaves(1, { rBase: 0.082, leafCount: 5, leafScale: 0.84, leafMinT: 0.18, leafMaxT: 0.74, twistDir: -1, delayShift: 0.08 })
  addLilyHead(1, { scale: 0.76, axisVec: v3(0.46, 0.76, -0.46), openOffset: 0.16, delayBase: 0.10, tint: PAL.blushTint, tintAmt: 0.14 })

  addStemAndLeaves(2, { rBase: 0.076, leafCount: 5, leafScale: 0.78, leafMinT: 0.20, leafMaxT: 0.74, twistDir: 1, delayShift: 0.14 })
  addLilyHead(2, { scale: 0.70, axisVec: v3(-0.56, 0.70, -0.44), openOffset: 0.24, delayBase: 0.16, tint: PAL.ivoryTint, tintAmt: 0.12 })

  addStemAndLeaves(3, { rBase: 0.062, leafCount: 2, leafScale: 0.65, leafMinT: 0.42, leafMaxT: 0.72, twistDir: -1, delayShift: 0.18 })
  addLilyHead(3, { scale: 0.62, axisVec: v3(0.32, 0.90, -0.26), openOffset: 0.5, delayBase: 0.22, tint: PAL.crimsonTint, tintAmt: 0.12, sealedBud: true })

  const attributes = pack(ctx.out, rnd)
  const langs = new Set(ctx.out.map((w) => w.ph.lang))
  return { attributes, count: ctx.out.length, languages: langs.size, headBase: headBases[0], headBases }
}
