import gsap from 'gsap'
import { STORY_DURATION } from '../story/chapters'

/**
 * Master 40-second narrative timeline driving the multi-lily bouquet,
 * concentric ripples, typographic candlelit portrait, atmosphere & camera.
 *
 *   0.0 –  5.5  Ch I   · A Whisper     — motes awaken; hero bud forms on the black mirror
 *   5.5 – 12.0  Ch II  · Taking Root   — 3 lily stems + 1 bud stem surge upward
 *  12.0 – 18.0  Ch III · The Promise   — emerald lance leaves spiral open
 *  18.0 – 24.5  Ch IV  · First Light   — petals open; first candlelight portrait names swirl in
 *  24.5 – 31.5  Ch V   · Her Portrait  — full golden-anther bloom + portrait coalesces behind
 *  31.5 – 40.0  Finale · Mizbha Fathima — cinematic pull-back framing portrait, lilies & reflection
 */
export const DURATION = STORY_DURATION

export function createGrowthTimeline(u, cam, { onComplete } = {}) {
  const set = {
    uGrow: 0.06, uAssemble: 0, uBudScale: 0.16, uBloom: 0, uLeaf: 0, uLeafOpen: 0, uSway: 0, uDust: 0, uPortrait: 0,
  }
  for (const [k, v] of Object.entries(set)) u[k].value = v
  Object.assign(cam, { radius: 4.5, az: 30, el: 13, follow: 1, ty: 1.4 })

  const tl = gsap.timeline({ defaults: { lazy: false }, onComplete })
  tl.to(u.uDust, { value: 1, duration: 4.5, ease: 'sine.out' }, 0)
    .to(u.uAssemble, { value: 1, duration: 25.0, ease: 'none' }, 0.4)
    .to(u.uBudScale, { value: 1, duration: 12.5, ease: 'power1.inOut' }, 0.5)
    .to(u.uGrow, { value: 1, duration: 15.0, ease: 'sine.inOut' }, 1.2)
    .to(u.uLeaf, { value: 1, duration: 9.5, ease: 'sine.inOut' }, 5.5)
    .to(u.uLeafOpen, { value: 1, duration: 8.5, ease: 'sine.inOut' }, 10.5)
    .to(u.uBloom, { value: 1, duration: 14.5, ease: 'sine.inOut' }, 13.5)
    .to(u.uPortrait, { value: 1, duration: 11.8, ease: 'sine.inOut' }, 18.8)
    .to(u.uSway, { value: 1, duration: 4.5, ease: 'sine.inOut' }, 25.5)
    // camera choreography synced to the 6 chapters
    .to(cam, { radius: 6.4, az: 56, el: 12, duration: 5.5, ease: 'sine.inOut' }, 0)
    .to(cam, { radius: 8.8, az: 96, el: 15, duration: 6.5, ease: 'sine.inOut' }, 5.5)
    .to(cam, { radius: 10.6, az: 142, el: 20, duration: 6.0, ease: 'sine.inOut' }, 12.0)
    .to(cam, { radius: 12.2, az: 186, el: 24, follow: 0.45, ty: 5.4, duration: 6.5, ease: 'sine.inOut' }, 18.0)
    .to(cam, { radius: 14.5, az: 214, el: 16, follow: 0.15, ty: 4.4, duration: 7.0, ease: 'sine.inOut' }, 24.5)
    .to(cam, { radius: 20.5, az: 222, el: 8, follow: 0, ty: 2.35, duration: 8.5, ease: 'sine.inOut' }, 31.5)
  return tl
}
