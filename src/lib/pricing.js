// Shared by the shop, Vercel and the Supabase POS function. All amounts in pesos.
export const REGULAR = 899
export const SINGLE = 419
export const GLOSS_REGULAR = 499
export const GLOSS = 289
export const DUO = 619
export const GLOSS_PAIR = GLOSS * 2
export const PAIR = SINGLE * 2
export const SHIPPING = 80
export const MAX_QTY = 3
// Keep the live limit until the three-unit SQL and lumi-pos updates are deployed together.
export const orderLimit = preview => preview ? MAX_QTY : 2
const valid = n => Number.isInteger(n) && n >= 0 && n <= MAX_QTY

export function quote(blush, gloss) {
  if (!valid(blush) || !valid(gloss) || blush + gloss === 0) return null
  const qty = blush + gloss
  const discount = Math.min(blush, gloss) * (SINGLE + GLOSS - DUO)
  const subtotal = blush * SINGLE + gloss * GLOSS - discount
  const shipping = !blush && gloss === 1 ? SHIPPING : 0
  return { blush, gloss, qty, subtotal, shipping, total: subtotal + shipping, discount }
}

export const totalFor = qty => quote(qty,0)?.total ?? null
export const mobileNumber = raw => {
  const digits = typeof raw === 'string' ? raw.trim() : ''
  if (!digits || !/^[+0-9()\s-]+$/.test(digits)) return null
  const phone = digits.replace(/[\s()-]/g,'').replace(/^\+?63(?=9\d{9}$)/,'0')
  return /^09\d{9}$/.test(phone) ? phone : null
}
