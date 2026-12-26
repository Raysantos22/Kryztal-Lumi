import assert from 'node:assert/strict'
import test from 'node:test'
import { Checkout, CheckoutError } from '../worker/checkout.js'

// Each fixture is isolated. No network, filesystem state, or live POS credentials.
const phone = '09000000000'
function order(fields = {}) {
  const { customer, ...rest } = fields
  return {
    key: crypto.randomUUID(), blush: 1, gloss: 0, method: 'cod',
    customer: {
      name: 'TEST DO NOT SHIP', phone, address_line: 'Sample Street', landmark: 'Gate A',
      province_id: 'P', district_id: 'D', commune_id: 'C', ...customer,
    },
    ...rest,
  }
}

function setup(stock = 200) {
  const entries = new Map()
  const storage = {
    get: async key => structuredClone(entries.get(key)),
    put: async (key, value) => { entries.set(key, structuredClone(value)) },
  }
  const calls = []
  const areas = {
    provinces: [['P', 'Laguna'], ['P2', 'Cebu']],
    'districts:P': [['D', 'Calamba'], ['D2', 'Santa Rosa']],
    'districts:P2': [['D3', 'Cebu City']],
    'communes:P:D': [['C', 'Real']],
    'communes:P:D2': [['C2', 'Balibago']],
    'communes:P2:D3': [['C3', 'Lahug']],
  }
  const pos = {
    stock, glossStock: 20,
    async locations(level, p, d) {
      return (areas[[level, p, d].filter(Boolean).join(':')] || []).map(([id, name]) => ({ id, name }))
    },
    async catalog() {
      return { stock: this.stock, glossStock: this.glossStock, unit: 419, scale: 100, warehouseId: 'wh', productId: 'prod', variationId: 'sku' }
    },
    async create(input) {
      calls.push(input)
      this.stock -= input.blush
      this.glossStock -= input.gloss
      return { id: String(calls.length), status: 0, cod: input.total }
    },
    async lookup(id, scale) {
      assert.equal(scale, 100)
      const { customer, total } = calls[Number(id) - 1]
      return { id, status: 2, tracking: 'DUMMY-123', cod: total, phone: customer.phone, customer }
    },
  }
  return { service: new Checkout(storage, pos), entries, calls, pos, storage }
}

const expectedError = (status, code) => e => e instanceof CheckoutError && e.status === status && e.code === code
const invalid = expectedError(422, 'invalid_input')
const pending = expectedError(409, 'pending')
const missing = expectedError(404, 'not_found')

test('Double-clicks share a single POS write and a retry after restart returns the same receipt', async () => {
  const { service, storage, pos, calls } = setup(1)
  const input = order()
  const [receipt, repeat] = await Promise.all([service.submit(input), service.submit(structuredClone(input))])
  assert.deepEqual(repeat, receipt)
  assert.equal(receipt.total, 419)
  assert.equal(receipt.status, 'new')
  assert.deepEqual(await new Checkout(storage, pos).submit(input), receipt)
  await assert.rejects(service.submit({ ...input, blush: 2 }), pending)
  await assert.rejects(service.submit({ ...input, customer: { ...input.customer, name: 'Another customer' } }), pending)
  assert.equal(calls.length, 1)
  assert.equal(pos.stock, 0)
})

test('Two intentional orders for one customer have separate references and inventory deductions', async () => {
  const { service, calls, pos } = setup(4)
  const [first, second] = await Promise.all([service.submit(order({ blush: 2 })), service.submit(order({ blush: 2 }))])
  assert.notEqual(first.order_no, second.order_no)
  assert.equal(calls.length, 2)
  assert.deepEqual(calls.map(c => c.ref), [first.order_no, second.order_no])
  assert.deepEqual(calls.map(c => c.total), [838, 838])
  assert.equal(pos.stock, 0)
})

test('Only catalog data, validated locations and server prices reach the POS', async () => {
  const { service, calls } = setup()
  const receipt = await service.submit(order({
    blush: 2, total: 0, cod: 1, discount: 999, shipping_fee: -20, ref: 'FORGED',
    catalog: { stock: 999, unit: 1 }, warehouse_id: 'wrong', variation_id: 'wrong',
    items: [{ variation_id: 'wrong', quantity: 99 }],
    customer: { phone: '+63 900 000 0000', province: 'wrong', city: 'wrong', barangay: 'wrong', shop_id: 777 },
  }))
  assert.equal(receipt.total, 838)
  assert.equal(receipt.quantity, 2)
  assert.match(receipt.order_no, /^KL-[0-9A-F]{16}$/)
  assert.deepEqual(calls[0], {
    ref: receipt.order_no, total: 838, qty: 2, blush: 2, gloss: 0,
    catalog: { stock: 200, glossStock: 20, unit: 419, scale: 100, warehouseId: 'wh', productId: 'prod', variationId: 'sku' },
    customer: { ...order().customer, province: 'Laguna', city: 'Calamba', barangay: 'Real' },
  })
})

test('Three of each product uses three Duo discounts and requires all six units in stock', async () => {
  const { service, pos, calls, entries } = setup(3)
  const input = order({ blush: 3, gloss: 3 })
  pos.glossStock = 2
  await assert.rejects(service.submit(input), expectedError(409, 'out_of_stock'))
  assert.equal(entries.size, 0)
  assert.equal(calls.length, 0)
  pos.glossStock = 3
  const receipt = await service.submit(input)
  assert.equal(receipt.quantity, 6)
  assert.equal(receipt.total, 1857)
  assert.equal(receipt.shipping, 0)
  assert.deepEqual([pos.stock, pos.glossStock], [0, 0])
})

test('Invalid payment, quantity, mobile, product, address, or request key is rejected before checkout', async () => {
  const { service, calls, entries } = setup()
  for (const fields of [
    ...[0, 4, -1, 1.5, '2', true, null].map(blush => ({ blush })),
    ...[4, -1, 1.5, "2", true, null].map(gloss => ({ gloss })),
    ...['', '021234567', '09123', '09000000000x', '+1 555 555 5555', 9000000000].map(value => ({ customer: { phone: value } })),
    { method: 'gcash' }, { method: null }, { product: 'crystal-blush' },
    { key: 'not-a-valid-key' }, { key: [crypto.randomUUID()] }, { website: 'bot-filled' },
    { customer: { address_line: 'A' } }, { customer: { landmark: 'line\nbreak' } },
    { customer: { province_id: 'unexpected/segment' } }, { customer: { commune_id: '' } },
  ]) await assert.rejects(service.submit(order(fields)), invalid)
  assert.equal(calls.length, 0)
  assert.equal(entries.size, 0)
})

test('Locations must match the chosen province and city, even after lists are cached', async () => {
  const { service, calls, entries } = setup()
  await service.locations('communes', 'P', 'D2')
  await service.locations('districts', 'P2')
  for (const customer of [
    { province_id: 'unlisted' }, { district_id: 'D3', commune_id: 'C3' },
    { commune_id: 'C2' }, { commune_id: 'C3' }, { district_id: 'D2', commune_id: 'C' },
  ]) await assert.rejects(service.submit(order({ customer })), invalid)
  await assert.rejects(service.locations('warehouses'), invalid)
  assert.equal(entries.size, 0)
  assert.equal(calls.length, 0)
  assert.equal((await service.submit(order())).total, 419)
})

test('A fresh stock check serializes competing orders for the last piece', async () => {
  const { service, calls, pos } = setup(1)
  const [first, last] = await Promise.allSettled([service.submit(order()), service.submit(order())])
  assert.equal(first.status, 'fulfilled')
  assert.equal(last.status, 'rejected')
  assert.ok(expectedError(409, 'out_of_stock')(last.reason))
  assert.equal(calls.length, 1)
  assert.equal(pos.stock, 0)
})

test('Unknown or insufficient stock never sends a write or blocks a later valid retry', async () => {
  const { service, calls, entries, pos } = setup()
  const input = order({ blush: 2 })
  for (pos.stock of [null, NaN, '200', 0, 1]) {
    await assert.rejects(service.submit(input), expectedError(409, 'out_of_stock'))
  }
  assert.equal(calls.length, 0)
  assert.equal(entries.size, 0)
  pos.stock = 2
  assert.equal((await service.submit(input)).total, 838)
})

test('Uncertain writes stay pending across restarts and never replay or produce false receipts', async () => {
  for (const result of [
    new Error('Simulated upstream timeout'), { status: 0, cod: 419 }, { id: '1', status: 0, cod: 5 },
    { id: '1', status: 6, cod: 419 }, { id: '1', status: 7, cod: 419 },
  ]) {
    const { service, pos, storage, entries } = setup()
    let attempts = 0
    pos.create = async () => {
      attempts++
      if (result instanceof Error) throw result
      return result
    }
    const input = order()
    await assert.rejects(service.submit(input), pending)
    await assert.rejects(new Checkout(storage, pos).submit(input), pending)
    const [entry] = entries.values()
    assert.equal(entry.id, undefined)
    await assert.rejects(service.track({ ref: entry.ref, phone }), missing)
    assert.equal(attempts, 1)
  }
})

test('A lost receipt write cannot cause a second POS order on retry', async () => {
  const { service, storage, calls, pos } = setup()
  const put = storage.put
  storage.put = (key, item) => {
    if (item.id) throw new Error('Storage unavailable')
    return put(key, item)
  }
  const input = order()
  await assert.rejects(service.submit(input), pending)
  await assert.rejects(new Checkout(storage, pos).submit(input), pending)
  assert.equal(calls.length, 1)
})

test('Tracking needs both identifiers and hides personal details and internal IDs', async () => {
  const { service, entries, pos } = setup()
  const receipt = await service.submit(order())
  const ref = receipt.order_no
  const latest = await service.track({ ref: ref.toLowerCase(), phone: '+639000000000' })
  assert.deepEqual(latest, {
    order_no: ref, quantity: 1, blush: 1, gloss: 0, shipping: 0, total: 419, created_at: receipt.created_at, status: 'shipped',
    tracking_no: 'DUMMY-123', preview: false,
  })
  const stored = JSON.stringify([...entries.values()])
  for (const value of Object.values(order().customer).filter(s => s.length > 4)) assert.equal(stored.includes(value), false)
  const validLookup = pos.lookup.bind(pos)
  for (const input of [
    { ref, phone: '09000000001' }, { ref: 'KL-0000000000000000', phone }, { ref: [ref], phone }, { ref }, { phone }, null,
  ]) await assert.rejects(service.track(input), missing)
  pos.lookup = async (...args) => ({ ...await validLookup(...args), id: '999' })
  await assert.rejects(service.track({ ref, phone }), missing)
})

test('A retry cannot turn a gloss into a blush or use the same key for another basket', async () => {
  const { service, pos, calls } = setup(1)
  const input = order({blush: 0, gloss: 1})
  const one = await service.submit(input)
  assert.equal(one.total, 369)
  assert.equal(one.shipping, 80)
  await assert.rejects(service.submit({...input, blush: 1, gloss: 0}), pending)
  assert.deepEqual(await service.submit(input), one)
  assert.equal(pos.glossStock, 19)
  assert.equal(pos.stock, 1)
  assert.equal(calls.length, 1)
})

test('Selling the last gloss in a Duo stops a second Duo without consuming another blush', async () => {
  const { service, pos, calls } = setup(2)
  pos.glossStock = 1
  const one = await service.submit(order({gloss: 1}))
  assert.equal(one.total, 619)
  assert.equal(one.shipping, 0)
  await assert.rejects(service.submit(order({gloss: 1})), expectedError(409, 'out_of_stock'))
  assert.equal(calls.length, 1)
  assert.equal(pos.stock, 1)
  assert.equal(pos.glossStock, 0)
  assert.equal((await service.submit(order())).total, 419)
})
