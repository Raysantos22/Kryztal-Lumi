import { BLUSH_SPF } from './crystalBlush.js'

const slideFor = (product) => (slug, label, alt) => ({
  slug: `${product}-${slug}`,
  width: 1536,
  height: 1536,
  widths: [160, 480, 800, 1536],
  label,
  alt,
})

const gallerySlide = slideFor('magic-blush')
const glossSlide = slideFor('magic-lip-gloss')

export const ASSETS = {
  compactTop: {
    slug: 'magic-blush-front',
    width: 1254,
    height: 1254,
    widths: [160, 480, 800, 1254],
    label: 'Closed',
    alt: 'Kryztal Lumi Magic Blush with pink lettering on the clear round lid',
  },
  compactOpen: {
    slug: 'magic-blush-open',
    width: 1254,
    height: 1254,
    widths: [160, 480, 800, 1254],
    label: 'Open',
    alt: 'Open Magic Blush compact showing the pale yellow blush',
  },
  blushProduct: gallerySlide('product', 'Product',
    'Magic Blush in a clear compact beside a glossy swatch fading from yellow to rosy pink.'),
  blushVideo: {
    ...gallerySlide('poster', 'Video',
      '19-second video showing the Magic Blush compact and an illustration of the tint on cheeks.'),
    video: '/images/magic/magic-blush-cheeks.mp4',
  },
  blushShade: gallerySlide('shade', 'Shade',
    'Illustration showing pale yellow Magic Blush in the compact and rosy pink on the cheeks. The shade varies with your skin’s pH.'),
  blushHowTo: gallerySlide('how-to', 'How to',
    'Lightly tap blush onto the apples of your cheeks with a clean fingertip. Pat upward along your cheekbones as the rosy tint develops.'),
  blushDetails: gallerySlide('details', 'Details',
    `Magic Blush is a pH-adapting cheek blush with ${BLUSH_SPF}, a light cherry scent and a dewy finish.`),
  blushFormula: gallerySlide('formula', 'Formula',
    'Magic Blush contains jojoba oil, beeswax, aloe vera oil and vitamin E, with a light cherry scent.'),
  glossProduct: glossSlide('product', 'Product',
    'Kryztal Lumi Magic Lip Gloss with a flower keychain in front of a glossy drop that fades from sheer peach-rose to pink.'),
  glossVideo: {
    ...glossSlide('poster', 'Video',
      '19-second Magic Lip Gloss video showing the clear rollerball, peach-rose gloss, pink shade swatch and clip-on flower charm.'),
    video: '/images/magic/magic-lip-gloss.mp4',
  },
  glossHowTo: glossSlide('how-to', 'How to',
    'A model applies Magic Lip Gloss. Glide the clear rollerball over your lips and add a second coat for extra shine.'),
  glossDetails: glossSlide('details', 'Details',
    'Sheer peach-rose in the tube and glossy pink on the lips, with a clear rollerball and a clip-on flower charm.'),
  glossStyle: glossSlide('style', 'Style',
    'Magic Lip Gloss and its flower charm clipped to a pink bag.'),
}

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

const gallery = (ids) => ids.map((id) => {
  const { alt, video } = ASSETS[id]
  return { id, url: assetUrl(id), alt, ...(video && { video }) }
})

// Use the same ordered media for the storefront and the catalog fallback.
export const LAUNCH_GALLERY = gallery([
  'blushProduct', 'blushVideo', 'blushShade', 'blushHowTo', 'blushDetails', 'blushFormula',
])
export const GLOSS_GALLERY = gallery([
  'glossProduct', 'glossVideo', 'glossHowTo', 'glossDetails', 'glossStyle',
])

const BY_URL = new Map(Object.entries(ASSETS).flatMap(([key, a]) => a.widths.map((w) => [variantUrl(a, w), key])))
export const assetKeyForUrl = (url) => BY_URL.get(url) || null

// The studio assets are square. Keep other product photos uncropped.
export const photoFit = url => assetKeyForUrl(url) ? 'object-cover' : 'object-contain'
