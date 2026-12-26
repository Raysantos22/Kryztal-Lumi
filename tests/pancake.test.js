import assert from 'node:assert/strict'
import test from 'node:test'
import { Pancake } from '../worker/pancake.js'
import { selectCatalog } from '../worker/selection.js'

// Offline contract tests. All requests are intercepted by the injected function.
const config = {
  PANCAKE_API_KEY: 'test-key', PANCAKE_SHOP_ID: '91',
  PANCAKE_WAREHOUSE_ID: 'wh-1', PANCAKE_VARIATION_ID: 'magic-1',
  PANCAKE_GLOSS_VARIATION_ID: 'gloss-1',
}
const customer = {
  name: 'TEST — DO NOT SHIP', phone: '09000000000',
  address_line: 'Unit 1', landmark: 'Gate 2', province: 'Laguna', city: 'Calamba',
  barangay: 'Real', province_id: 'P', district_id: 'D', commune_id: 'C',
}
const ref = 'KL-1234567890ABCDEF'
const note = 'Kryztal Lumi · ' + ref
// Expected COD, shipping, discount per gloss and optional discount per blush.
const baskets = [
  [1, 0, 419, 0, 0], [2, 0, 838, 0, 0],
  [0, 1, 369, 80, 0], [0, 2, 578, 0, 0],
  [1, 1, 619, 0, 89], [2, 1, 1038, 0, 89],
  [1, 2, 908, 0, 44.50], [2, 2, 1238, 0, 89],
  [3, 0, 1257, 0, 0], [0, 3, 867, 0, 0],
  [1, 3, 1197, 0, 0, 89], [2, 3, 1527, 0, 0, 89],
  [3, 1, 1457, 0, 89], [3, 2, 1657, 0, 89], [3, 3, 1857, 0, 89],
]

function fixture(scale = 1, env = config, [blush, gloss, total, shipping, discount, blushDiscount = 0] = baskets[0]) {
  const currency = scale === 1 ? 'PHP' : 'PHP100'
  const bin = { warehouse_id: 'wh-1', remain_quantity: 200, actual_remain_quantity: 299 }
  const variation = {
    id: 'magic-1', product_id: 'real-product', retail_price: 419 * scale,
    product: { name: 'Kryztal Lumi Magic Blush Lip Balm' },
    variations_warehouses: [{ warehouse_id: 'other', remain_quantity: 999 }, bin],
  }
  const glossBin = { warehouse_id: 'wh-1', available_quantity: 42, remain_quantity: 99 }
  const glossVariation = {
    id: 'gloss-1', display_id: 'KL-GLOSS-01', product_id: 'gloss-product', retail_price: 289 * scale,
    product: { name: 'Kryztal Lumi Magic Lip Gloss', display_id: 'KL-MAGIC-GLOSS', is_published: false },
    variations_warehouses: [glossBin, { warehouse_id: 'other', remain_quantity: 999 }],
  }
  const shop = { id: 91, currency, name: 'KRYZTAL LUMI', extra: 'private' }
  const warehouse = { id: 'wh-1', name: 'Default warehouse', country_code: '63', allow_create_order: true }
  const order = {
    shop_id: 91, id: 110, system_id: 12, custom_id: ref, note, cod: total * scale, status: 0, order_currency: currency,
    bill_phone_number: '+639000000000', partner: { extend_code: 'TR-123' },
    warehouse_id: 'wh-1', shipping_fee: shipping * scale, is_free_shipping: !shipping, customer_pay_fee: !!shipping,
    items: [
      gloss && {
        product_id: 'gloss-product', variation_id: 'gloss-1', quantity: gloss,
        one_time_product: false, is_discount_percent: false,
        variation_info: { retail_price: 289 * scale }, discount_each_product: discount * scale,
      },
      blush && {
        product_id: 'real-product', variation_id: 'magic-1', quantity: blush,
        one_time_product: false, is_discount_percent: false,
        variation_info: { retail_price: 419 * scale }, discount_each_product: blushDiscount * scale,
      },
    ].filter(Boolean),
  }
  const handlers = {
    '/shops': { shops: [shop, { id: 90, name: 'Different shop' }] },
    '/shops/91/warehouses': { data: [warehouse] },
    '/shops/91/products/variations': { data: [glossVariation, variation, { product: { name: 'Other' } }] },
    '/shops/91/orders': order,
    '/shops/91/orders/12': { data: order, success: true },
  }
  const calls = []
  const pos = new Pancake(env, async (url, { method, body, redirect }) => {
    const { origin, pathname, searchParams } = new URL(url)
    calls.push({ origin, pathname, query: Object.fromEntries(searchParams), ids: searchParams.getAll('variation_ids[]'),
      method, body: body && JSON.parse(body), redirect })
    const payload = handlers[pathname.replace(/^\/api\/v1/, '')]
    if (payload instanceof Error) throw payload
    if (payload == null) return new Response('unhandled fake path', { status: 404 })
    return Response.json(payload)
  })
  const entry = {ref, blush, gloss, qty: blush + gloss, total, scale}
  return { pos, calls, handlers, shop, order, entry, variation, glossVariation, bin, glossBin, warehouse }
}

for (const scale of [1, 100]) for (const basket of baskets) {
  const [blush, gloss, total, shipping, discount] = basket
  test(`POS basket with ${blush} blush and ${gloss} gloss, scale ${scale}`, async () => {
    const { pos, calls, order, entry, handlers } = fixture(scale, config, basket)
    const catalog = await pos.catalog()
    assert.deepEqual(catalog, {
      stock: 200, unit: 419, scale, productId: 'real-product', variationId: 'magic-1', warehouseId: 'wh-1',
      glossStock: 42, glossUnit: 289, glossProductId: 'gloss-product', glossVariationId: 'gloss-1',
    })
    assert.deepEqual(calls[2].ids, ['magic-1', 'gloss-1'])
    if (!Number.isInteger(discount * scale)) {
      await assert.rejects(pos.create({...entry, customer, catalog}))
      assert.equal(calls.some(c => c.method === 'POST'), false)
      return
    }
    const expected = { id: '12', cod: total, status: 0 }
    assert.deepEqual(await pos.create({...entry, customer, catalog}), expected)
    const { method, body } = calls.at(-1)
    assert.equal(method, 'POST')
    assert.equal(body.merge_order, false)
    assert.equal(body.is_abandoned_order, false)
    assert.equal(body.shipping_fee, shipping * scale)
    assert.equal(body.is_free_shipping, shipping === 0)
    assert.equal(body.customer_pay_fee, shipping > 0)
    assert.equal(body.warehouse_id, 'wh-1')
    assert.equal(body.shipping_address.country_code, '63')
    assert.equal(body.shipping_address.full_address, 'Unit 1, Gate 2, Real, Calamba, Laguna')
    assert.equal(body.note, note)
    assert.deepEqual(body.items, [...order.items].reverse())
    assert.equal(body.cod, total * scale)
    assert.equal(body.cod, body.items.reduce((sum, item) =>
      sum + (item.variation_info.retail_price - item.discount_each_product) * item.quantity, body.shipping_fee))
    handlers['/shops/91/orders'] = { data: [order] }
    assert.deepEqual(await pos.findReceipt(entry, customer.phone), expected)
    assert.deepEqual(await pos.lookup('12', scale), { id: '12', cod: total, status: 0, phone: customer.phone, tracking: 'TR-123' })
    assert.equal(calls.filter(c => c.method === 'POST').length, 1)
    for (const call of calls) {
      assert.equal(call.origin, 'https://pos.pages.fm')
      assert.equal(call.query.api_key, 'test-key')
      assert.equal(call.redirect, 'error')
    }
  })
}

test('Discovery returns configured shop, warehouse and eligible products without extra fields', async () => {
  const { pos } = fixture(100)
  const discovery = await pos.discover()
  assert.deepEqual(discovery, {
    shops: [{ id: '91', name: 'KRYZTAL LUMI', currency: 'PHP100' }],
    warehouses: [{ id: 'wh-1', name: 'Default warehouse' }],
    variations: [
      { id: 'gloss-1', name: 'Kryztal Lumi Magic Lip Gloss', price: 289, sku:'KL-GLOSS-01', productCode:'KL-MAGIC-GLOSS' },
      { id: 'magic-1', name: 'Kryztal Lumi Magic Blush Lip Balm', price: 419 },
    ],
  })
  assert.deepEqual(selectCatalog(discovery, '91'), {
    shop:'91', warehouse:'wh-1', variation:'magic-1', glossVariation:'gloss-1',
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
    f => { f.glossVariation.product.name = 'Kryztal Lumi Magic Blush Lip Balm' },
    f => { f.glossVariation.retail_price = 419 },
    f => { f.glossVariation.product.is_removed = true },
    f => { f.glossVariation.is_hidden = true },
    f => { f.glossBin.variation_id = 'magic-1' },
    f => { f.glossBin.shop_id = 9 },
    f => { f.glossBin.warehouse_id = 'wrong' },
    f => { f.glossBin.not_permission_view_quantity = true },
    f => { f.glossBin.available_quantity = 1.1 },
  ]) {
    const f = fixture()
    alter(f)
    await assert.rejects(f.pos.catalog())
  }
  for (const id of ['', 'magic-1', 'missing']) {
    await assert.rejects(fixture(1, {...config, PANCAKE_GLOSS_VARIATION_ID:id}).pos.catalog())
  }
  const { pos, bin, glossBin, calls } = fixture()
  bin.available_quantity = 1
  glossBin.available_quantity = -2
  const catalog = await pos.catalog()
  assert.equal(catalog.stock, 1)
  assert.equal(catalog.glossStock, 0)
  const input = {ref, customer, catalog, blush:1, gloss:0, qty:1, total:419}
  await assert.rejects(pos.create({...input, total:1}))
  await assert.rejects(pos.create({...input, qty:2}))
  await assert.rejects(pos.create({...input, blush:2, qty:2, total:838}))
  await assert.rejects(pos.create({...input, gloss:1, qty:2, total:619}))
  await assert.rejects(pos.create({...input, catalog:{...catalog, glossVariationId:'magic-1'}}))
  assert.equal(calls.some(c => c.method === 'POST'), false)
})

test('Reject mismatched COD and unknown write outcomes with no automatic retries or private errors', async () => {
  for (const value of [
    new Error('https://pos.pages.fm?api_key=test-key'), { success: false, message: 'test-key' },
    { id: 1, shop_id: 91, status: 0, cod: 100 }, { id: 1, shop_id: 92, status: 0, cod: 419 },
    { shop_id: 91, status: 0, cod: 419 },
  ]) {
    const { pos, handlers, calls, entry } = fixture()
    const catalog = await pos.catalog()
    handlers['/shops/91/orders'] = value
    await assert.rejects(pos.create({...entry, customer, catalog}), e => !e.message.includes('test-key'))
    assert.equal(calls.filter(c => c.method === 'POST').length, 1)
  }
})

test('Both create and reconciliation reject mismatched fees, flags, quantities and discount lines', async () => {
  for (const [index, change] of [
    [2, o => { o.shipping_fee = 0 }],
    [2, o => { o.is_free_shipping = true }],
    [2, o => { o.customer_pay_fee = false }],
    [4, o => { o.shipping_fee = 8000 }],
    [4, o => { o.is_free_shipping = false }],
    [4, o => { o.customer_pay_fee = true }],
    [4, o => { o.warehouse_id = 'elsewhere' }],
    [4, o => { o.items.pop() }],
    [4, o => { o.items[1] = o.items[0] }],
    [4, o => { o.items[0].one_time_product = true }],
    [4, o => { o.items[0].discount_each_product = 0 }],
    [4, o => { o.items[0].is_discount_percent = true }],
    [4, o => { o.items[1].variation_info.retail_price = 54900 }],
    [6, o => { o.items[0].quantity = 1 }],
    [10, o => { o.items[1].discount_each_product = 0 }],
  ]) {
    const {pos, order, entry, handlers, calls} = fixture(100, config, baskets[index])
    change(order)
    await assert.rejects(pos.create({...entry, customer, catalog:await pos.catalog()}), /reconciliation/)
    handlers['/shops/91/orders'] = {data:[order]}
    assert.equal(await pos.findReceipt(entry, customer.phone), null)
    assert.equal(calls.filter(c => c.method === 'POST').length, 1)
  }
})

test('Pre-cutover receipts can be reconciled and tracked without re-pricing or replaying', async () => {
  const {pos, order, handlers, calls} = fixture(100)
  const entry = {ref, qty:2, total:1000, scale:100}
  order.cod = 100000
  order.items = [{variation_id:'magic-1', quantity:2, discount_each_product:4900}]
  delete order.customer_pay_fee
  delete order.is_free_shipping
  handlers['/shops/91/orders'] = {data:[order]}
  assert.deepEqual(await pos.findReceipt(entry, customer.phone), {id:'12', status:0, cod:1000})
  assert.equal((await pos.lookup('12', 100)).cod, 1000)
  assert.equal(await pos.findReceipt(entry, '09999999999'), null)
  order.items[0].variation_id = 'gloss-1'
  assert.equal(await pos.findReceipt(entry, customer.phone), null)
  assert.equal(calls.some(c => c.method === 'POST'), false)
})
