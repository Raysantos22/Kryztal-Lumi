import assert from 'node:assert/strict'
import test from 'node:test'
import { Pancake } from '../worker/pancake.js'

// Offline contract tests. All requests are intercepted by the injected function.
const config = {
  PANCAKE_API_KEY: 'test-key', PANCAKE_SHOP_ID: '91',
  PANCAKE_WAREHOUSE_ID: 'wh-1', PANCAKE_VARIATION_ID: 'magic-1',
}
const customer = {
  name: 'TEST — DO NOT SHIP', phone: '09000000000',
  address_line: 'Unit 1', landmark: 'Gate 2', province: 'Laguna', city: 'Calamba',
  barangay: 'Real', province_id: 'P', district_id: 'D', commune_id: 'C',
}
const ref = 'KL-TEST-01'

function fixture(scale = 1, env = config) {
  const currency = scale === 1 ? 'PHP' : 'PHP100'
  const bin = { warehouse_id: 'wh-1', remain_quantity: 200, actual_remain_quantity: 299 }
  const variation = {
    id: 'magic-1', product_id: 'real-product', retail_price: 549 * scale,
    product: { name: 'Kryztal Lumi Magic Blush Lip Balm' },
    variations_warehouses: [{ warehouse_id: 'other', remain_quantity: 999 }, bin],
  }
  const shop = { id: 91, currency, name: 'KRYZTAL LUMI', extra: 'private' }
  const warehouse = { id: 'wh-1', name: 'Default warehouse', country_code: '63', allow_create_order: true }
  const order = {
    shop_id: 91, id: 110, system_id: 12, custom_id: ref, cod: 549 * scale, status: 0, order_currency: currency,
    bill_phone_number: '+639000000000', partner: { extend_code: 'TR-123' },
  }
  const handlers = {
    '/shops': { shops: [shop, { id: 90, name: 'Different shop' }] },
    '/shops/91/warehouses': { data: [warehouse] },
    '/shops/91/products/variations': { data: [variation, { product: { name: 'Other' } }] },
    '/shops/91/orders': order,
    '/shops/91/orders/12': { data: order, success: true },
  }
  const calls = []
  const pos = new Pancake(env, async (url, { method, body, redirect }) => {
    const { origin, pathname, searchParams } = new URL(url)
    calls.push({ origin, pathname, query: Object.fromEntries(searchParams), method, body: body && JSON.parse(body), redirect })
    const payload = handlers[pathname.replace(/^\/api\/v1/, '')]
    if (payload instanceof Error) throw payload
    if (payload == null) return new Response('unhandled fake path', { status: 404 })
    return Response.json(payload)
  })
  return { pos, calls, handlers, shop, order, variation, bin, warehouse }
}

for (const scale of [1, 100]) for (const qty of [1, 2]) {
  test('COD ' + qty + ' × Magic Blush, scale ' + scale, async () => {
    const { pos, calls, order } = fixture(scale)
    const total = qty === 1 ? 549 : 1000
    order.cod = total * scale
    const catalog = await pos.catalog()
    assert.deepEqual(catalog, { stock: 200, unit: 549, scale, productId: 'real-product', variationId: 'magic-1', warehouseId: 'wh-1' })
    assert.equal(calls[2].query['variation_ids[]'], 'magic-1')
    assert.deepEqual(await pos.create({ ref, qty, total, customer, catalog }), { id: '12', cod: total, status: 0 })
    const { method, body } = calls.at(-1)
    assert.equal(method, 'POST')
    assert.equal(body.merge_order, false)
    assert.equal(body.is_abandoned_order, false)
    assert.equal(body.shipping_fee, 0)
    assert.equal(body.is_free_shipping, true)
    assert.equal(body.warehouse_id, 'wh-1')
    assert.equal(body.shipping_address.country_code, '63')
    assert.equal(body.shipping_address.full_address, 'Unit 1, Gate 2, Real, Calamba, Laguna')
    const [item] = body.items
    assert.equal(item.one_time_product, false)
    assert.equal(item.product_id, 'real-product')
    assert.equal(item.variation_id, 'magic-1')
    assert.equal(item.quantity, qty)
    assert.equal(item.variation_info.retail_price, 549 * scale)
    assert.equal(item.discount_each_product, (qty === 1 ? 0 : 49) * scale)
    assert.equal(body.cod, (item.variation_info.retail_price - item.discount_each_product) * qty)
    assert.deepEqual(await pos.lookup('12', scale), { id: '12', cod: total, status: 0, phone: customer.phone, tracking: 'TR-123' })
    for (const call of calls) {
      assert.equal(call.origin, 'https://pos.pages.fm')
      assert.equal(call.query.api_key, 'test-key')
      assert.equal(call.redirect, 'error')
    }
  })
}

test('Discovery returns configured shop, warehouse and eligible products without extra fields', async () => {
  const { pos } = fixture(100)
  assert.deepEqual(await pos.discover(), {
    shops: [{ id: '91', name: 'KRYZTAL LUMI', currency: 'PHP100' }],
    warehouses: [{ id: 'wh-1', name: 'Default warehouse' }],
    variations: [{ id: 'magic-1', name: 'Kryztal Lumi Magic Blush Lip Balm', price: 549 }],
  })
  const init = fixture(1, { PANCAKE_API_KEY: 'test-key' })
  assert.equal((await init.pos.discover()).variations.length, 0)
  assert.equal(init.calls.length, 1)
})

test('Locations respect the selected Philippine province and city', async () => {
  const { pos, handlers, calls } = fixture()
  handlers['/geo/provinces'] = { data: [{ id: 3, name: 'Laguna' }] }
  handlers['/geo/districts'] = { data: [{ id: 'D', name: 'Calamba', province_id: '3' }] }
  handlers['/geo/communes'] = { data: [
    { id: 'C', name: 'Real', province_id: '3', district_id: 'D' },
    { id: 'Y', name: 'Other', province_id: '3', district_id: 'X' },
  ] }
  assert.deepEqual(await pos.locations('provinces'), [{ id: '3', name: 'Laguna' }])
  assert.equal(calls[0].query.country_code, '63')
  assert.deepEqual(await pos.locations('districts', '3'), [{ id: 'D', name: 'Calamba' }])
  assert.deepEqual(await pos.locations('communes', '3', 'D'), [{ id: 'C', name: 'Real' }])
  assert.deepEqual(calls[2].query, { province_id: '3', district_id: 'D', api_key: 'test-key' })
  await assert.rejects(pos.locations('communes', '3'))
})

test('Inventory fails closed on catalog changes and never sells more than available', async () => {
  for (const alter of [
    f => { f.shop.currency = 'USD' },
    f => { f.variation.product.name = 'Crystal Blush' },
    f => { f.variation.retail_price = 899 },
    f => { f.warehouse.allow_create_order = false },
    f => { f.bin.not_permission_view_quantity = true },
    f => { f.bin.warehouse_id = 'wrong' },
    f => { f.variation.is_locked = true },
  ]) {
    const f = fixture()
    alter(f)
    await assert.rejects(f.pos.catalog())
  }
  const { pos, bin, calls } = fixture()
  bin.available_quantity = 1
  const catalog = await pos.catalog()
  assert.equal(catalog.stock, 1)
  await assert.rejects(pos.create({ ref, qty: 1, total: 1, customer, catalog }))
  await assert.rejects(pos.create({ ref, qty: 2, total: 1000, customer, catalog }))
  assert.equal(calls.some(c => c.method === 'POST'), false)
})

test('Reject mismatched COD and unknown write outcomes with no automatic retries or private errors', async () => {
  for (const value of [
    new Error('https://pos.pages.fm?api_key=test-key'), { success: false, message: 'test-key' },
    { id: 1, shop_id: 91, status: 0, cod: 100 }, { id: 1, shop_id: 92, status: 0, cod: 549 },
    { shop_id: 91, status: 0, cod: 549 },
  ]) {
    const { pos, handlers, calls } = fixture()
    const catalog = await pos.catalog()
    handlers['/shops/91/orders'] = value
    await assert.rejects(pos.create({ ref, qty: 1, total: 549, customer, catalog }), e => !e.message.includes('test-key'))
    assert.equal(calls.filter(c => c.method === 'POST').length, 1)
  }
})
