import { REGULAR, SINGLE, GLOSS, GLOSS_PAIR, DUO, SHIPPING, MAX_QTY } from '../lib/pricing.js'
import { formatMoney } from '../lib/format.js'
import { ASSETS, LAUNCH_GALLERY, assetUrl } from './assets.js'
import { LAUNCH_SLUG } from './crystalBlush.js'

export const product = {
  kind: 'blush',
  id: LAUNCH_SLUG,
  slug: LAUNCH_SLUG,
  name: 'Magic Blush',
  subtitle: 'Tone-adapting clear-to-pink lip balm',
  description: 'A moisturizing lip balm that transforms from clear to a natural rosy pink based on your lips’ pH level. It keeps lips soft, hydrated, and glossy while providing SPF 15 sun protection.',
  price: SINGLE,
  compare_at_price: REGULAR,
  max_per_order: MAX_QTY,
  is_active: true,
  is_featured: true,
  track_stock: true,
  stock: 0, // Replaced by the inventory response. Never assume stock is available.
  variants: [],
  images: LAUNCH_GALLERY.map((id) => ({ id, url: assetUrl(id), alt: ASSETS[id].alt })),
  specs: [
    { label: 'Product', value: 'Lip balm' },
    { label: 'Finish', value: 'Glossy' },
    { label: 'Shade', value: 'Clear to rosy pink' },
    { label: 'Packaging', value: 'Round compact' },
  ],
}

export const gloss = {
  kind: 'gloss',
  id: 'magic-lip-gloss',
  slug: 'magic-lip-gloss',
  name: 'Magic Lip Gloss',
  subtitle: 'Clear gloss with a keychain loop',
  description: 'A clear lip gloss in a pocket-sized tube with a bright pink cap.\n\nUse the loop on the cap to keep your gloss with your keys or clip it to a bag.',
  price: GLOSS,
  max_per_order: MAX_QTY,
  is_active: true,
  is_featured: false,
  track_stock: true,
  stock: 0,
  variants: [],
  images: [{ id: 'gloss', url: '/images/magic/gloss.webp', alt: 'Kryztal Lumi Magic Lip Gloss with a pink cap and keychain loop' }],
  specs: [
    { label: 'Product', value: 'Lip gloss' },
    { label: 'Shade', value: 'Clear' },
    { label: 'Packaging', value: 'Tube with a keychain loop' },
  ],
}

export function stockedProducts({stock, glossStock}) {
  const available = n => Number.isInteger(n) && n > 0 ? n : 0
  return [{...product, stock:available(stock)}, {...gloss, stock:available(glossStock)}]
}

const shippingPolicy = `We ship throughout the Philippines. Shipping costs ${formatMoney(SHIPPING)} if you order one Magic Lip Gloss on its own. Every order with Magic Blush and every order with two glosses ships free.`

export const settings = {
  store_name: 'Kryztal Lumi',
  currency: 'PHP',
  tagline: 'A little color. A little Lumi.',
  cod_enabled: true,
  gcash_enabled: false,
  free_shipping_mode: 'threshold',
  free_shipping_threshold: SINGLE,
  min_order_amount: 0,
  low_stock_threshold: 5,
  announcement_enabled: true,
  announcement_text: 'Fast Shipping and Cash On Delivery (COD)',
  about: 'Kryztal Lumi is an online beauty shop in the Philippines. Magic Blush lip balm goes on clear and develops into a rosy pink that varies with your lips’ natural pH. For clear shine, try Magic Lip Gloss.',
  shipping_policy: shippingPolicy,
  faq: [
    { q: 'What shade is Magic Blush?', a: 'It goes on clear and develops into a soft pink. The shade can vary with your lips’ natural pH.' },
    { q: 'How do I order the Duo?', a: `Choose the Duo on either product page or add both products to your bag. Each Magic Blush and Magic Lip Gloss pair costs ${formatMoney(DUO)} with free shipping. The discount applies automatically.` },
    { q: 'How much is Magic Lip Gloss?', a: `One costs ${formatMoney(GLOSS)} plus ${formatMoney(SHIPPING)} shipping, or ${formatMoney(GLOSS + SHIPPING)} on delivery. Two cost ${formatMoney(GLOSS_PAIR)} with free shipping.` },
    { q: 'How much is delivery?', a: shippingPolicy },
    { q: 'When do I pay?', a: 'Pay the courier in cash when your order arrives.' },
    { q: 'How can I check my order?', a: 'Open Track order and enter your order number and the mobile number you used at checkout.' },
  ],
}
