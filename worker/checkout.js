import { mobileNumber, quote } from '../src/lib/pricing.js'

export class CheckoutError extends Error {
  constructor(status, message, code = 'invalid_input') {
    super(message)
    this.status = status
    this.code = code
  }
}
const invalid = message => { throw new CheckoutError(422, message) }
const text = (s, min, max) => {
  if (typeof s !== 'string' || s.trim().length < min || s.length > max || Array.from(s).some(c => c.charCodeAt(0) < 32))
    invalid('Please check the delivery details.')
  return s.trim()
}
export const locationId = value => {
  if (typeof value !== 'string' || !/^[\w.-]{1,64}$/.test(value)) invalid('Select a valid delivery area.')
  return value
}
export function validate(body) {
  if (body?.product || body?.qty != null)
    invalid('The shop prices changed. Refresh the page to review your items.')
  const pricing = quote(body?.blush,body?.gloss)
  if (!pricing || body.method !== 'cod' || body.website)
    invalid('Choose your products and cash on delivery.')
  if (typeof body.key !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(body.key))
    invalid('Please refresh this page and try again.')
  const c = body.customer
  const phone = mobileNumber(c?.phone)
  if (!phone) invalid('Enter a Philippine mobile number.')
  return {
    key: body.key, blush: pricing.blush, gloss: pricing.gloss, qty: pricing.qty, total: pricing.total,
    customer: {
      name: text(c.name, 2, 90), phone, address_line: text(c.address_line, 3, 200),
      landmark: text(c.landmark ?? '', 0, 100),
      province_id: locationId(c.province_id), district_id: locationId(c.district_id), commune_id: locationId(c.commune_id),
    },
  }
}

const orderState = code => ({
  0:'new', 17:'new', 11:'new', 12:'confirmed', 13:'confirmed', 20:'confirmed', 1:'confirmed',
  8:'confirmed', 9:'packed', 2:'shipped', 3:'delivered', 16:'delivered', 4:'returning',
  15:'partial', 5:'returned', 6:'cancelled', 7:'cancelled',
})[code] || 'processing'

export const digest = async s => {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s))
  return Array.from(new Uint8Array(bytes), b => b.toString(16).padStart(2, '0')).join('')
}
const receipt = (entry, latest) => ({
  order_no: entry.ref, quantity: entry.qty, total: entry.total, created_at: entry.when,
  blush: entry.blush ?? entry.qty, gloss: entry.gloss ?? 0,
  shipping: entry.blush == null ? 0 : quote(entry.blush,entry.gloss).shipping,
  status: orderState(latest?.status ?? entry.status), tracking_no: latest?.tracking || null,
  preview: entry.preview,
  ...(Number.isFinite(latest?.cod) && latest.cod >= 0 && latest.cod !== entry.total
    ? {current_cod: latest.cod} : {}),
})

export class Checkout {
  constructor(storage, pos, preview = false) {
    this.storage = storage
    this.pos = pos
    this.preview = preview
    this.queue = Promise.resolve()
    this.areas = new Map()
  }

  async locations(level, province, city) {
    if (!['provinces', 'districts', 'communes'].includes(level)) invalid('Select a delivery area.')
    const p = level === 'provinces' ? '' : locationId(province)
    const d = level === 'communes' ? locationId(city) : ''
    const key = JSON.stringify([level,p,d])
    const old = this.areas.get(key)
    if (old && old.until > Date.now()) return old.rows
    const rows = await this.pos.locations(level, p, d)
    if (this.areas.size >= 128) this.areas.delete(this.areas.keys().next().value)
    this.areas.set(key, {rows, until: Date.now() + 3600_000})
    return rows
  }

  async submit(body) {
    const input = validate(body)
    // Serialize this store's writes, including fresh stock checks. A rejected
    // request must never disable the next customer's checkout.
    const run = this.queue.then(() => this.#place(input))
    this.queue = run.catch(() => {})
    return run
  }

  async #reconcile(entry, phone) {
    if (typeof this.pos.findReceipt !== 'function' || !entry?.verification ||
        await digest(JSON.stringify([entry.ref,phone])) !== entry.verification) return null
    try {
      const found = await this.pos.findReceipt(entry, phone)
      if (!found?.id || found.cod!==entry.total || !Number.isInteger(found.status)) return null
      const {verification: _unused, ...base} = entry
      const confirmed={...base, id:found.id, status:found.status}
      await this.storage.put('order:'+entry.ref,confirmed)
      return confirmed
    } catch { return null }
  }

  async #place({key, blush, gloss, qty, total, customer}) {
    const ref = 'KL-' + key.replaceAll('-', '').slice(0, 16).toUpperCase()
    const receiptKey = 'order:' + ref
    const fingerprint = await digest(JSON.stringify([key, blush, gloss, total, customer]))
    const existing = await this.storage.get(receiptKey)
    const unclear = () => {
      throw new CheckoutError(409, 'We could not confirm order ' + ref + '. Please keep this number and check with the shop before ordering again.', 'pending')
    }
    if (existing) {
      if (existing.fingerprint !== fingerprint)
        throw new CheckoutError(409, 'The details for this order changed. Check order ' + ref + ' before ordering again.', 'pending')
      // Resume an interrupted submission only if Supabase has not yet
      // claimed it for the first external write. Never dispatch on tracking.
      if (!existing.id && existing.destination && !existing.dispatchAt && this.storage.saveOrders &&
          typeof this.pos.dispatchSaved === 'function') {
        try {
          const result=await this.pos.dispatchSaved(ref,blush,gloss)
          if (!result.id || result.cod!==total || !Number.isInteger(result.status) || [6,7].includes(result.status)) unclear()
          const {destination:_dest,verification:_check,...base}=existing
          const confirmed={...base,id:result.id,status:result.status}
          await this.storage.put(receiptKey,confirmed)
          return receipt(confirmed)
        } catch { unclear() }
      }
      const confirmed=existing.id ? existing : await this.#reconcile(existing,customer.phone)
      if (!confirmed) unclear()
      return receipt(confirmed)
    }
    const {province_id:p, district_id:d, commune_id:b} = customer
    const [provinces, cities, barangays, catalog] = await Promise.all([
      this.locations('provinces'), this.locations('districts', p), this.locations('communes',p,d), this.pos.catalog(),
    ])
    for (const [label,id,rows] of [['province',p,provinces],['city',d,cities],['barangay',b,barangays]]) {
      const match = rows.find(row => row.id === id)
      if (!match) invalid('Please choose a valid province, city and barangay.')
      customer[label] = match.name
    }
    if ((blush && (!Number.isSafeInteger(catalog.stock) || catalog.stock < blush)) ||
        (gloss && (!Number.isSafeInteger(catalog.glossStock) || catalog.glossStock < gloss)))
      throw new CheckoutError(409, 'Stock changed. Please review the quantity before ordering.', 'out_of_stock')
    // The shop stores delivery details in Supabase before POS dispatch.
    // Keep customer fields out of the receipt itself.
    // Remain pending if a POST times out after POS might have received it.
    const entry = {ref, fingerprint, blush, gloss, qty, total, when:new Date().toISOString(), scale:catalog.scale, preview:this.preview}
    const verification=await digest(JSON.stringify([ref,customer.phone]))
    await this.storage.put(receiptKey, {...entry,verification},customer)
    try {
      const result = await this.pos.create({ref,blush,gloss,qty,total,customer,catalog})
      if (!result.id || result.cod !== total || !Number.isInteger(result.status) || [6,7].includes(result.status)) unclear()
      const confirmed = {...entry, id:result.id, status:result.status}
      await this.storage.put(receiptKey, confirmed)
      return receipt(confirmed)
    } catch {
      unclear()
    }
  }

  async track(body) {
    const phone = mobileNumber(body?.phone)
    const ref = (typeof body?.ref === 'string' ? body.ref : '').trim().toUpperCase()
    const missing = () => { throw new CheckoutError(404,'Please check your order number and phone number.', 'not_found') }
    if (!phone || !/^KL-[A-F0-9]{16}$/.test(ref)) missing()
    let entry = await this.storage.get('order:' + ref)
    if (entry && !entry.id) entry=await this.#reconcile(entry,phone)
    if (!entry?.id) missing()
    const latest = await this.pos.lookup(entry.id, entry.scale)
    if (latest.phone !== phone || latest.id !== entry.id) missing()
    return receipt(entry, latest)
  }
}
