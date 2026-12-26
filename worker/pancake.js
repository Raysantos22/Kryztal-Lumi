// Server-only adapter for https://pos.pancake.ph/developers/api/en.
// The POS key travels in a query parameter. Never log a fetch URL or raw response.
const BASE = 'https://pos.pages.fm/api/v1'
import { SINGLE, GLOSS, quote } from '../src/lib/pricing.js'
const clean = value => String(value ?? '').trim()
const same = (a, b) => a != null && b != null && String(a) === String(b)

function requireValue(condition, message = 'Invalid POS response') {
  if (!condition) throw new Error(message)
}

function positiveId(id) {
  requireValue(/^[1-9]\d*$/.test(clean(id)) && Number.isSafeInteger(Number(id)), 'Invalid POS numeric ID')
  return clean(id)
}

function rows(value) {
  requireValue(Array.isArray(value))
  return value
}

function one(list, id, field = 'id') {
  const matches = rows(list).filter(row => same(row?.[field], id))
  requireValue(matches.length === 1, 'POS configuration mismatch')
  return matches[0]
}

function currencyScale(currency) {
  requireValue(currency === 'PHP' || currency === 'PHP100', 'Expected a PHP or PHP100 POS shop')
  return currency === 'PHP' ? 1 : 100
}

const blushName = /\bmagic[\s-]+blush\b/i
const glossName = /\bmagic[\s-]+lip[\s-]*gloss\b/i

function eligible(v) {
  return (blushName.test(v?.product?.name) || glossName.test(v?.product?.name)) &&
    !v.is_hidden && !v.is_removed && !v.is_locked && !v.product.is_locked && !v.product.is_removed
}

// Match magic_order_prices: keep the existing gloss allocation unless the
// discount would require a fraction of a cent per gloss (1 or 2 pairs in 3).
function unitDiscounts({ blush, gloss, discount }, scale) {
  if (!gloss) return [0, 0]
  if ((discount * 100) % gloss !== 0) return [discount * scale / blush, 0]
  return [0, discount * scale / gloss]
}

// Check before the one-time database claim and again at the point of dispatch.
export function canFulfill(catalog, sale) {
  const { blush, gloss } = sale
  return catalog.unit === SINGLE && (catalog.scale === 1 || catalog.scale === 100) &&
    Number.isSafeInteger(catalog.stock) && catalog.stock >= blush &&
    Number.isSafeInteger(catalog.glossStock) && catalog.glossStock >= gloss &&
    // POS money must be integral in the shop currency. ₱44.50 needs PHP100.
    unitDiscounts(sale, catalog.scale).every(Number.isSafeInteger)
}

function normalizePhone(value) {
  const phone = clean(value).replace(/[\s()-]/g, '').replace(/^\+?63(?=9\d{9}$)/, '0')
  requireValue(/^09\d{9}$/.test(phone), 'Invalid POS mobile number')
  return phone
}

export class Pancake {
  #key
  #fetch

  constructor(env, fetchFn = fetch) {
    this.#key = clean(env.PANCAKE_API_KEY)
    this.#fetch = fetchFn
    this.shopId = clean(env.PANCAKE_SHOP_ID)
    this.warehouseId = clean(env.PANCAKE_WAREHOUSE_ID)
    this.variationId = clean(env.PANCAKE_VARIATION_ID)
    this.glossVariationId = clean(env.PANCAKE_GLOSS_VARIATION_ID)
  }

  async #request(path, params = {}, order) {
    requireValue(this.#key, 'Missing POS API key')
    const query = new URLSearchParams()
    for (const [key, value] of Object.entries(params)) {
      for (const part of Array.isArray(value) ? value : [value]) query.append(key, part)
    }
    query.set('api_key', this.#key)
    // A write timeout is ambiguous. The caller reconciles by reference, never by replaying the POST.
    let body
    try {
      const send = this.#fetch
      const response = await send(BASE + path + '?' + query, {
        method: order ? 'POST' : 'GET',
        redirect: 'error',
        signal: AbortSignal.timeout(10000),
        headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
        ...(order ? { body: JSON.stringify(order) } : {}),
      })
      if (!response.ok) throw new Error()
      body = await response.json()
    } catch {
      throw new Error('POS request could not be confirmed')
    }
    requireValue(body && typeof body === 'object' && body.success !== false && !body.error, 'POS request rejected')
    return body
  }

  #path(section) {
    return '/shops/' + positiveId(this.shopId) + '/' + section
  }

  async #shops() {
    const result = await this.#request('/shops')
    const list = rows(result.shops ?? result.data)
    if (this.shopId) {
      const shop = one(list, this.shopId)
      // The list endpoint can omit currency. Never infer the PHP/PHP100 scale.
      if (!shop.currency) {
        const info = await this.#request('/shops/' + positiveId(this.shopId))
        const details = info.shop ?? info.data
        requireValue(same(details?.id, this.shopId), 'POS shop mismatch')
        return [{...shop, currency:details.currency}]
      }
    }
    return list
  }

  async #warehouses() {
    const { data } = await this.#request(this.#path('warehouses'))
    return rows(data).filter(w => w.allow_create_order !== false && (!w.shop_id || same(w.shop_id, this.shopId)))
  }

  async #variations(params) {
    const { data } = await this.#request(this.#path('products/variations'), {
      product_status: 'not_locked', ...params,
    })
    return rows(data).filter(eligible)
  }

  // For local configuration only. Never expose this method as a public route.
  async discover() {
    const all = await this.#shops()
    const selected = this.shopId ? [one(all, this.shopId)] : all
    const shops = selected.map(({ id, name, currency }) => ({ id: String(id), name, currency }))
    if (!this.shopId) return { shops, warehouses: [], variations: [] }
    const scale = currencyScale(shops[0].currency)
    const [warehouses, variations] = await Promise.all([
      this.#warehouses(), this.#variations({ search: 'Magic', page_size: '100' }),
    ])
    return {
      shops,
      warehouses: warehouses.map(({ id, name }) => ({ id, name })),
      variations: variations.map(v => {
        const productCode = v.product.custom_id || v.product.display_id
        const sku = v.custom_id || v.display_id
        return {
          id: v.id,
          ...(productCode ? {productCode} : {}),
          ...(sku ? {sku} : {}),
          name: [v.product.name, ...(v.fields ?? []).map(f => f.value)].filter(Boolean).join(' · '),
          price: Number.isSafeInteger(v.retail_price) ? v.retail_price / scale : null,
        }
      }),
    }
  }

  async catalog() {
    return (await this.inventory()).catalog
  }

  #inventoryItem(variations, id, name, price) {
    const item = one(variations, id)
    requireValue(name.test(item.product.name) && clean(item.product_id) &&
      (!item.shop_id || same(item.shop_id, this.shopId)), 'POS product mismatch')
    requireValue(item.retail_price === price, 'Unexpected POS retail price')
    const bin = one(item.variations_warehouses, this.warehouseId, 'warehouse_id')
    requireValue(!bin.not_permission_view_quantity &&
      (!bin.shop_id || same(bin.shop_id, this.shopId)) &&
      (!bin.variation_id || same(bin.variation_id, id)), 'POS inventory unavailable')
    const available = bin.available_quantity ?? bin.remain_quantity
    requireValue(Number.isSafeInteger(available), 'Invalid POS quantity')
    const count = x => Number.isSafeInteger(x) ? x : null
    return {
      productId: item.product_id, variationId: item.id,
      stock:{sellable:Math.max(0, available), physical:count(bin.actual_remain_quantity),
        waiting:count(bin.waiting_quantity ?? bin.waitting_quantity),pending:count(bin.pending_quantity)},
      productCode: item.product.custom_id || item.product.display_id,
      sku:item.custom_id || item.display_id,
    }
  }

  // Inventory evidence for the private integration test, never served as a public route.
  async inventory() {
    requireValue(this.warehouseId && this.variationId && this.glossVariationId && this.shopId &&
      this.variationId !== this.glossVariationId, 'Invalid POS configuration')
    const [shops, warehouses, variations] = await Promise.all([
      this.#shops(), this.#warehouses(),
      this.#variations({ 'variation_ids[]': [this.variationId, this.glossVariationId] }),
    ])
    const scale = currencyScale(one(shops, this.shopId).currency)
    const warehouse = one(warehouses, this.warehouseId)
    requireValue(!warehouse.country_code || same(warehouse.country_code, '63'), 'Expected a Philippine warehouse')
    const blush = this.#inventoryItem(variations, this.variationId, blushName, SINGLE * scale)
    const gloss = this.#inventoryItem(variations, this.glossVariationId, glossName, GLOSS * scale)
    return {
      catalog: {
        stock: blush.stock.sellable, glossStock: gloss.stock.sellable, scale, warehouseId: warehouse.id,
        unit: SINGLE, productId: blush.productId, variationId: blush.variationId,
        glossUnit: GLOSS, glossProductId: gloss.productId, glossVariationId: gloss.variationId,
      },
      stock: blush.stock, productCode: blush.productCode, sku: blush.sku,
      glossStock: gloss.stock, glossProductCode: gloss.productCode, glossSku: gloss.sku,
    }
  }

  async locations(level, provinceId, cityId) {
    const province = clean(provinceId)
    const city = clean(cityId)
    let query
    if (level === 'provinces') query = { country_code: '63' }
    else if (level === 'districts' && province) query = { province_id: province }
    else if (level === 'communes' && province && city) query = { province_id: province, district_id: city }
    else throw new Error('Invalid POS location request')
    const { data } = await this.#request('/geo/' + level, query)
    return rows(data).filter(place =>
      clean(place.id) && clean(place.name) &&
      (!place.country_code || same(place.country_code, '63')) &&
      (!query.province_id || !place.province_id || same(place.province_id, province)) &&
      (!query.district_id || !place.district_id || same(place.district_id, city))
    ).map(({ id, name }) => ({ id: clean(id), name: clean(name) }))
  }

  #order(response, scale) {
    const order = response.data ?? response
    requireValue((scale === 1 || scale === 100) && same(order.shop_id, this.shopId))
    if (order.order_currency) requireValue(currencyScale(order.order_currency) === scale)
    const id = positiveId(order.system_id ?? order.id)
    const { status, cod } = order
    requireValue(Number.isInteger(status) && Number.isSafeInteger(cod) && cod >= 0)
    return { id, status, cod: cod / scale }
  }

  #items(sale, scale, catalog) {
    const { blush, gloss } = sale
    const [blushDiscount, glossDiscount] = unitDiscounts(sale, scale)
    const items = []
    const add = (product_id, variation_id, quantity, price, unitDiscount) => {
      items.push({
        product_id, variation_id, quantity, one_time_product: false, is_discount_percent: false,
        variation_info: { retail_price: price * scale },
        discount_each_product: unitDiscount,
      })
    }
    if (blush) add(catalog?.productId, this.variationId, blush, SINGLE, blushDiscount)
    if (gloss) add(catalog?.glossProductId, this.glossVariationId, gloss, GLOSS, glossDiscount)
    return items
  }

  #matchesOrder(raw, sale, scale, catalog, legacy = false) {
    const items = this.#items(sale, scale, catalog)
    if (raw.is_abandoned_order || !same(raw.warehouse_id, this.warehouseId) ||
        raw.shipping_fee !== sale.shipping * scale ||
        (!legacy && (raw.customer_pay_fee !== (sale.shipping > 0) ||
          raw.is_free_shipping !== (sale.shipping === 0))) ||
        !Array.isArray(raw.items) || raw.items.length !== items.length) return false
    // POS may return lines in either order. Require the exact set of variations.
    return items.every(expected => {
      const line = raw.items.find(i => same(i?.variation_id, expected.variation_id))
      return line?.quantity === expected.quantity && !line.one_time_product &&
        (!expected.product_id || same(line.product_id, expected.product_id)) &&
        (legacy || (!line.is_discount_percent &&
          (line.discount_each_product ?? 0) === expected.discount_each_product &&
          (line.variation_info?.retail_price == null ||
            line.variation_info.retail_price === expected.variation_info.retail_price)))
    })
  }

  async create({ ref, blush, gloss, qty, total, customer, catalog }) {
    const sale = quote(blush, gloss)
    requireValue(clean(ref) && sale && qty === sale.qty && total === sale.total, 'Invalid POS order')
    const { warehouseId, variationId, productId, glossVariationId, glossProductId, glossUnit, scale } = catalog
    requireValue(warehouseId && warehouseId === this.warehouseId && variationId && variationId === this.variationId &&
      glossVariationId && glossVariationId === this.glossVariationId && glossVariationId !== variationId &&
      productId && glossProductId && glossUnit === GLOSS && canFulfill(catalog, sale), 'Invalid POS inventory')
    const { name, address_line, landmark, province, city, barangay, province_id, district_id, commune_id } = customer
    requireValue([name, address_line, province, city, barangay, province_id, district_id, commune_id].every(v => clean(v)),
      'Incomplete delivery address')
    const phone = normalizePhone(customer.phone)
    const address = [address_line, landmark].filter(Boolean).join(', ')
    const payload = {
      shop_id: Number(positiveId(this.shopId)), warehouse_id: warehouseId, status: 0,
      merge_order: false, is_abandoned_order: false, received_at_shop: false,
      custom_id: ref, note: 'Kryztal Lumi · ' + ref,
      bill_full_name: name, bill_phone_number: phone,
      shipping_fee: sale.shipping * scale, customer_pay_fee: sale.shipping > 0,
      is_free_shipping: sale.shipping === 0, cash: 0, cod: total * scale,
      shipping_address: {
        country_code: '63', full_name: name, phone_number: phone, address,
        full_address: [address, barangay, city, province].join(', '),
        province_id, district_id, commune_id,
      },
      items: this.#items(sale, scale, catalog),
    }
    const response = await this.#request(this.#path('orders'), {}, payload)
    const order = this.#order(response, scale)
    const raw = response.data ?? response
    requireValue(order.cod === total && ![6, 7].includes(order.status) &&
      this.#matchesOrder(raw, sale, scale, catalog) &&
      (raw.custom_id == null || raw.custom_id === ref), 'POS order needs reconciliation')
    return order
  }

  // A lost response must never cause another POST. Search by the original note,
  // then verify the exact catalog items and phone on the full order.
  async findReceipt(entry, phone) {
    const {ref,blush,gloss,qty,total,scale}=entry
    requireValue(/^KL-[0-9A-F]{16}$/.test(ref),'Invalid order reference')
    // Pre-cutover receipts have a saved total and a single blush quantity.
    const legacy = blush === undefined && gloss === undefined && [1, 2].includes(qty)
    const sale = legacy ? {blush:qty, gloss:0, shipping:0, qty, total} : quote(blush, gloss)
    if (!sale || sale.qty !== qty || sale.total !== total) return null
    const note = 'Kryztal Lumi · ' + ref
    const result=await this.#request(this.#path('orders'),{search:ref,page_size:'10'})
    const matches=rows(result.data).filter(row=>same(row.shop_id,this.shopId) && clean(row.note)===note)
    if(matches.length!==1)return null
    const id=positiveId(matches[0].system_id)
    const detail=await this.#request(this.#path('orders/'+id))
    const row=detail.data??detail
    const parsed=this.#order(detail,scale)
    if(!same(row.system_id,id) || clean(row.note)!==note || parsed.cod!==total ||
       !this.#matchesOrder(row, sale, scale, undefined, legacy) ||
       normalizePhone(row.bill_phone_number)!==phone)return null
    return parsed
  }

  async lookup(id, scale) {
    const response = await this.#request(this.#path('orders/' + positiveId(id)))
    const result = this.#order(response, scale)
    requireValue(same(result.id, id), 'POS order mismatch')
    const order = response.data ?? response
    const phone = normalizePhone(order.bill_phone_number)
    const tracking = clean(order.partner?.extend_code)
    return { ...result, phone, ...(tracking ? { tracking } : {}) }
  }
}
