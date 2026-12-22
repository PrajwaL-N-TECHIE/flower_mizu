// Lightweight device & performance profile tuned specifically for iPhone 14 (390×844, dpr 3) and mobile Safari.
export function getProfile() {
  if (typeof window === 'undefined') {
    return {
      isMobile: false, dpr: [1, 2], flowerDensity: 0.92, portraitRows: 108,
      reflectorRes: 1024, multisampling: 4, ambientCount: 820, pollenCount: 180,
    }
  }
  const ua = navigator.userAgent || ''
  const isIOS = /iPhone|iPad|iPod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  const isMobile = isIOS || /Android/i.test(ua) || Math.min(window.innerWidth, window.innerHeight) < 768
  return {
    isMobile,
    isIOS,
    dpr: isMobile ? [1, 1.75] : [1, 2],
    flowerDensity: isMobile ? 0.56 : 0.92,
    portraitRows: isMobile ? 74 : 108,
    reflectorRes: isMobile ? 512 : 1024,
    multisampling: isMobile ? 0 : 4,
    ambientCount: isMobile ? 420 : 820,
    pollenCount: isMobile ? 90 : 180,
  }
}
