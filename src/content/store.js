import { REGULAR, SINGLE, PAIR, MAX_QTY } from '../lib/pricing.js'
import { formatMoney } from '../lib/format.js'
import { ASSETS, LAUNCH_GALLERY, assetUrl } from './assets.js'
import { LAUNCH_SLUG } from './crystalBlush.js'

export const product = {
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

export const settings = {
  store_name: 'Kryztal Lumi',
  currency: 'PHP',
  tagline: 'A little color. A little Lumi.',
  cod_enabled: true,
  gcash_enabled: false,
  free_shipping_mode: 'all',
  min_order_amount: 0,
  low_stock_threshold: 5,
  announcement_enabled: true,
  announcement_text: 'Fast Shipping and Cash On Delivery (COD)',
  about: 'Kryztal Lumi is an online beauty shop in the Philippines. Our Magic Blush lip balm goes on clear and develops into a rosy pink that varies with your lips’ natural pH.',
  shipping_policy: 'We ship throughout the Philippines. Delivery is free for both single and two-piece orders.',
  faq: [
    { q: 'What shade is Magic Blush?', a: 'It goes on clear and develops into a soft pink. The shade can vary with your lips’ natural pH.' },
    { q: 'How do I get the two-piece deal?', a: `Choose a quantity of two. The total changes automatically from ${formatMoney(SINGLE)} for one to ${formatMoney(PAIR)} for two. No code is needed.` },
    { q: 'How much is delivery?', a: 'Shipping is free throughout the Philippines.' },
    { q: 'When do I pay?', a: 'Pay the courier in cash when your order arrives.' },
    { q: 'How can I check my order?', a: 'Open Track order and enter your order number and the mobile number you used at checkout.' },
  ],
}
