import { REGULAR, SINGLE, GLOSS, GLOSS_REGULAR, GLOSS_PAIR, DUO, SHIPPING, MAX_QTY, orderLimit } from '../lib/pricing.js'
import { formatMoney } from '../lib/format.js'
import { GLOSS_GALLERY, LAUNCH_GALLERY } from './assets.js'
import { BLUSH_SHADE, BLUSH_SPF, LAUNCH_SLUG } from './crystalBlush.js'

export const product = {
  kind: 'blush',
  id: LAUNCH_SLUG,
  slug: LAUNCH_SLUG,
  name: 'Magic Blush',
  subtitle: `pH-adapting cheek blush with ${BLUSH_SPF}`,
  description: 'Magic Blush is pale yellow in the compact. On your cheeks, it turns rosy pink as it reacts to your skin’s natural pH.\n\nMade with jojoba oil, beeswax, aloe vera oil and vitamin E. The blush has a light cherry scent and a soft, dewy finish.',
  price: SINGLE,
  compare_at_price: REGULAR,
  max_per_order: MAX_QTY,
  is_active: true,
  is_featured: true,
  track_stock: true,
  stock: 0, // Replaced by the inventory response. Never assume stock is available.
  variants: [],
  images: LAUNCH_GALLERY,
  specs: [
    { label: 'Product', value: 'Cheek blush' },
    { label: 'Finish', value: 'Dewy' },
    { label: 'Shade', value: BLUSH_SHADE },
    { label: 'Sun protection', value: BLUSH_SPF },
    { label: 'Packaging', value: 'Round compact' },
  ],
}

export const gloss = {
  kind: 'gloss',
  id: 'magic-lip-gloss',
  slug: 'magic-lip-gloss',
  name: 'Magic Lip Gloss',
  subtitle: 'High-shine pink lip gloss',
  description: 'Magic Lip Gloss looks sheer peach-rose in the tube. Roll it onto your lips for a glossy pink finish.\n\nClip the flower charm to your bag or keys to keep your gloss handy for touch-ups.',
  details: 'Glide the clear rollerball over your lips. Add a second coat for extra shine.',
  price: GLOSS,
  compare_at_price: GLOSS_REGULAR,
  max_per_order: MAX_QTY,
  is_active: true,
  is_featured: false,
  track_stock: true,
  stock: 0,
  variants: [],
  images: GLOSS_GALLERY,
  specs: [
    { label: 'Product', value: 'Lip gloss' },
    { label: 'In the tube', value: 'Sheer peach-rose' },
    { label: 'On the lips', value: 'Glossy pink' },
    { label: 'Applicator', value: 'Clear rollerball' },
    { label: 'Accessory', value: 'Clip-on flower charm' },
  ],
}

export function stockedProducts({stock, glossStock, preview}) {
  const available = n => Number.isInteger(n) && n > 0 ? n : 0
  const max_per_order = orderLimit(preview)
  return [{...product, stock:available(stock), max_per_order}, {...gloss, stock:available(glossStock), max_per_order}]
}

const shippingPolicy = `We ship throughout the Philippines. Shipping costs ${formatMoney(SHIPPING)} for one Magic Lip Gloss on its own. Get free shipping with any Magic Blush or two or more glosses.`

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
  about: 'Kryztal Lumi is an online beauty shop in the Philippines. Magic Blush starts pale yellow and turns rosy pink on your cheeks as it reacts to your skin’s natural pH. Pair it with Magic Lip Gloss for a high-shine pink finish.',
  shipping_policy: shippingPolicy,
  faq: [
    { q: 'What shade is Magic Blush?', a: 'It’s pale yellow in the compact and turns rosy pink on your cheeks. The exact shade can vary with your skin’s natural pH.' },
    { q: 'How do I order the Duo?', a: `Choose the Duo on either product page or add both products to your bag. Each Magic Blush and Magic Lip Gloss pair costs ${formatMoney(DUO)} with free shipping. The discount applies automatically.` },
    { q: 'How much is Magic Lip Gloss?', a: `One costs ${formatMoney(GLOSS)} plus ${formatMoney(SHIPPING)} shipping, or ${formatMoney(GLOSS + SHIPPING)} on delivery. Two cost ${formatMoney(GLOSS_PAIR)} with free shipping.` },
    { q: 'How much is delivery?', a: shippingPolicy },
    { q: 'When do I pay?', a: 'Pay the courier in cash when your order arrives.' },
    { q: 'How can I check my delivery?', a: 'Open Shipping & payment and choose J&T Express or SPX Express. Enter the tracking number from your courier on its website.' },
  ],
}
