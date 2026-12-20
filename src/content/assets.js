// WebP variants of the two supplied photos. The compact has white margins
// above and below the product. Its square frame is applied in the layout.
export const ASSETS = {
  compactTop: {
    slug: 'compact',
    width: 1079,
    height: 1919,
    widths: [160, 480, 800, 1079],
    alt: 'Kryztal Lumi Magic Blush lip balm in a clear, round compact with pink lettering',
  },
  panCloseup: {
    slug: 'closeup',
    width: 1254,
    height: 1254,
    widths: [160, 480, 800, 1254],
    alt: 'Close-up of the pale yellow balm and the pink Magic Blush logo on the lid',
  },
}

export const LAUNCH_GALLERY = ['compactTop', 'panCloseup']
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

// The compact photos have large white margins. Keep the whole gloss tube
// visible in its portrait photo, including the cap and the keychain loop.
export const photoFit = url => assetKeyForUrl(url) ? 'object-cover object-[50%_46.5%]' : 'object-contain'
