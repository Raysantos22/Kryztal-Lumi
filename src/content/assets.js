// The in-hand photos stop at their native crop resolution.
export const ASSETS = {
  compactTop: {
    slug: 'magic-blush-front',
    width: 1254,
    height: 1254,
    widths: [160, 480, 800, 1254],
    label: 'Front',
    alt: 'Kryztal Lumi Magic Blush with pink lettering on the clear round lid',
  },
  compactOpen: {
    slug: 'magic-blush-open',
    width: 1254,
    height: 1254,
    widths: [160, 480, 800, 1254],
    label: 'Open',
    alt: 'Open Magic Blush compact on soft pink satin with the pale yellow lip balm visible',
  },
  inHand: {
    slug: 'magic-blush-hand',
    width: 810,
    height: 810,
    widths: [160, 480, 810],
    label: 'In hand',
    alt: 'Closed Magic Blush compact held in a palm to show its size and printed lid',
  },
  panCloseup: {
    slug: 'magic-blush-balm',
    width: 746,
    height: 746,
    widths: [160, 480, 746],
    label: 'Balm detail',
    alt: 'Close-up of the smooth butter-yellow balm in an open compact held in one hand',
  },
}

export const LAUNCH_GALLERY = ['compactTop', 'compactOpen', 'inHand', 'panCloseup']
const variantUrl = (a, width) => `/images/magic/${a.slug}-${width}.webp`

export function img(key, sizes = '100vw') {
  const a = ASSETS[key]
  if (!a) throw new Error(`Unknown image asset "${key}"`)
  return {
    src: variantUrl(a, a.width),
    srcSet: a.widths.map((w) => `${variantUrl(a, w)} ${w}w`).join(', '),
    sizes,
    width: a.width,
    height: a.height,
    alt: a.alt,
  }
}

export const assetUrl = (key) => img(key).src
const BY_URL = new Map(Object.entries(ASSETS).flatMap(([key, a]) => a.widths.map((w) => [variantUrl(a, w), key])))
export const assetKeyForUrl = (url) => BY_URL.get(url) || null

// Fit the portrait gloss tube inside the same square used for the compact.
export const photoFit = url => assetKeyForUrl(url) ? 'object-cover' : 'object-contain'
