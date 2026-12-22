// Six-beat poetic narrative synchronized with the 40-second lily bouquet timeline.
export const STORY_DURATION = 40

export const CHAPTERS = [
  {
    id: 0,
    start: 0.0,
    end: 5.5,
    line: 'Out of quiet darkness, a single name begins to gather…',
  },
  {
    id: 1,
    start: 5.5,
    end: 12.0,
    line: 'Three lilies and a secret bud rise in 118 tongues.',
  },
  {
    id: 2,
    start: 12.0,
    end: 18.0,
    line: 'Emerald leaves unfurl softly in the midnight air.',
  },
  {
    id: 3,
    start: 18.0,
    end: 24.5,
    line: 'Petals part like dawn across a silent mirror.',
  },
  {
    id: 4,
    start: 24.5,
    end: 31.5,
    line: 'Pearl silk, ruby heart, crowned in molten gold.',
  },
  {
    id: 5,
    start: 31.5,
    end: 40.0,
    name: 'Mizbha Fathima',
    line: 'One name. One hundred and eighteen voices. Always blooming.',
    finale: true,
  },
]

export function getChapterIndex(t) {
  for (let i = CHAPTERS.length - 1; i >= 0; i--) {
    if (t >= CHAPTERS[i].start) return i
  }
  return 0
}
