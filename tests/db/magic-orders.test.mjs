import { after, before, test } from 'node:test'
import assert from 'node:assert/strict'
import { as, createCheckoutDb, magicOrderSql } from './harness.js'
import { Ledger } from '../../server/ledger.js'
import { Checkout } from '../../worker/checkout.js'

const shop = '1022143038'
const owner = crypto.randomUUID()
const destination = { province_id: '00', district_id: '01', commune_id: '001' }
const customer = {
  name: 'TEST ONLY', phone: '09000000000', address_line: '123 Sample Street', landmark: '',
  province: 'Metro Manila', city: 'Quezon City', barangay: 'Bagumbayan', ...destination,
}
const pending = (blush, gloss, total) => ({
  ref: 'KL-' + crypto.randomUUID().replaceAll('-', '').slice(0, 16).toUpperCase(),
  qty: blush + gloss, blush, gloss, total, when: new Date().toISOString(),
  scale: 100, preview: false, fingerprint: 'a'.repeat(64), verification: 'b'.repeat(64),
})

let db
before(async () => {
  db = await createCheckoutDb()
  await db.query("INSERT INTO lumi_checkout.leases VALUES ($1, $2, now() + interval '5 minutes')", [shop, owner])
})
after(async () => { await db?.close() })

const one = async (sql, params) => (await db.query(sql, params)).rows[0]
const save = (entry, lease = owner) => as(db, 'lumi_checkout_app', null, async () =>
  (await one('SELECT lumi_checkout.save_magic_order($1,$2,$3,$4) AS saved',
    [shop, lease, JSON.stringify(entry), JSON.stringify(customer)])).saved)
const claim = ref => as(db, 'service_role', null, async () =>
  (await one('SELECT public.lumi_claim_magic_order($1) AS payload', [ref])).payload)
const receipt = ref => as(db, 'lumi_checkout_app', null, async () =>
  (await one('SELECT entry FROM lumi_checkout.receipts WHERE shop=$1 AND ref=$2', [shop, 'order:' + ref]))?.entry)

// These are independent expectations, not computed by the storefront calculator.
for (const [blush, gloss, glossUnit, subtotal, shipping, total, blushUnit = 419] of [
  [0, 1, 289, 289, 80, 369],
  [0, 2, 289, 578, 0, 578],
  [1, 0, 0, 419, 0, 419],
  [2, 0, 0, 838, 0, 838],
  [1, 1, 200, 619, 0, 619],
  [1, 2, 244.5, 908, 0, 908],
  [2, 1, 200, 1038, 0, 1038],
  [2, 2, 200, 1238, 0, 1238],
  [0, 3, 289, 867, 0, 867],
  [3, 0, 0, 1257, 0, 1257],
  [1, 3, 289, 1197, 0, 1197, 330],
  [2, 3, 289, 1527, 0, 1527, 330],
  [3, 1, 200, 1457, 0, 1457],
  [3, 2, 200, 1657, 0, 1657],
  [3, 3, 200, 1857, 0, 1857],
]) {
  test(`save and dispatch once for ${blush} blush and ${gloss} gloss`, async () => {
    const entry = pending(blush, gloss, total)
    const { ref, qty } = entry
    assert.equal(await save(entry), true)
    assert.equal(await save(entry), false)
    assert.deepEqual(await receipt(ref), { ...entry, destination })
    const order = await one(`
      SELECT subtotal::int, shipping_fee::int, total::int, currency FROM public.orders WHERE order_no=$1`, [ref])
    assert.deepEqual(order, { subtotal, shipping_fee: shipping, total, currency: 'PHP' })
    const lines = await db.query(`
      SELECT product_name, product_slug, quantity, unit_price::float8, line_total::float8, stock_reserved
        FROM public.order_items i JOIN public.orders o ON i.order_id=o.id
       WHERE o.order_no=$1 ORDER BY i.position`, [ref])
    assert.deepEqual(lines.rows, [
      { product_name: 'Magic Blush Lip Balm', product_slug: 'magic-blush', quantity: blush,
        unit_price: blushUnit, line_total: blushUnit * blush, stock_reserved: false },
      { product_name: 'Magic Lip Gloss', product_slug: 'magic-lip-gloss', quantity: gloss,
        unit_price: glossUnit, line_total: glossUnit * gloss, stock_reserved: false },
    ].filter(item => item.quantity))
    assert.deepEqual(await claim(ref), { ref, qty, blush, gloss, total, customer })
    assert.ok((await receipt(ref)).dispatchAt)
    assert.equal(await claim(ref), null)
  })
}

test('invalid quantities, forged prices, legacy payloads and extra fields never persist', async () => {
  const entry = pending(1, 1, 619)
  for (const changes of [
    { blush: 0, gloss: 0, qty: 0, total: 0 }, { blush: -1 }, { blush: 1.5 },
    { blush: 4, gloss: 0, qty: 4, total: 1676 }, { blush: 0, gloss: 4, qty: 4, total: 1156 },
    { blush: null }, { gloss: '1' }, { qty: 1 }, { qty: '2' }, { total: '619' },
    { blush: undefined, gloss: undefined, qty: 1, total: 549 },
    { gloss: 0, qty: 1, total: 549 }, { blush: 2, gloss: 0, total: 1000 },
    { blush: 0, qty: 1, total: 289 }, { total: 708 }, { total: 530 },
    { id: 'fake' }, { dispatchAt: entry.when }, { shipping: 0 }, { destination }, { preview: true },
  ]) {
    await assert.rejects(save({ ...entry, ...changes }), { code: '22023' }, JSON.stringify(changes))
  }
  assert.equal(await save(entry, crypto.randomUUID()), false)
  assert.equal(await receipt(entry.ref), undefined)
  assert.equal(await one('SELECT id FROM public.orders WHERE order_no=$1', [entry.ref]), undefined)
})

test('a changed receipt, order or line cannot be dispatched', async () => {
  const entry = pending(1, 2, 908)
  const { ref } = entry
  assert.equal(await save(entry), true)
  const { id } = await one('SELECT id FROM public.orders WHERE order_no=$1', [ref])
  for (const sql of [
    "UPDATE lumi_checkout.receipts SET entry=entry-'gloss' WHERE entry->>'ref'=$1",
    "UPDATE lumi_checkout.receipts SET entry=entry||'{\"id\":\"42\"}' WHERE entry->>'ref'=$1",
    "UPDATE lumi_checkout.receipts SET entry=entry||'{\"qty\":\"bad\"}' WHERE entry->>'ref'=$1",
    'UPDATE public.orders SET shipping_fee=80 WHERE id=$1',
    'UPDATE public.orders SET subtotal=997 WHERE id=$1',
    "UPDATE public.orders SET status='cancelled' WHERE id=$1",
    'UPDATE public.order_items SET unit_price=289 WHERE order_id=$1',
    'UPDATE public.order_items SET stock_reserved=true WHERE order_id=$1',
    "DELETE FROM public.order_items WHERE order_id=$1 AND product_slug='magic-lip-gloss'",
    `INSERT INTO public.order_items (order_id, product_name, product_slug, quantity, unit_price, line_total)
     VALUES ($1, 'Magic Blush Lip Balm', 'magic-blush', 1, 419, 419)`,
  ]) {
    await db.exec('BEGIN')
    try {
      await db.query(sql, [sql.includes('receipts') ? ref : id])
      assert.equal(await claim(ref), null, sql)
      assert.equal((await receipt(ref)).dispatchAt, undefined)
    } finally { await db.exec('ROLLBACK') }
  }
  assert.equal((await claim(ref)).total, 908)
})

test('an error inserting gloss rolls back the entire mixed order', async () => {
  const entry = pending(1, 1, 619)
  await db.exec(`ALTER TABLE public.order_items ADD CONSTRAINT reject_gloss
    CHECK (product_slug <> 'magic-lip-gloss') NOT VALID`)
  try {
    await assert.rejects(save(entry), { code: '23514' })
    assert.equal(await receipt(entry.ref), undefined)
    assert.equal(await one('SELECT id FROM public.orders WHERE order_no=$1', [entry.ref]), undefined)
  } finally { await db.exec('ALTER TABLE public.order_items DROP CONSTRAINT reject_gloss') }
  assert.equal(await save(entry), true)
})

test('reinstalling both functions preserves historical receipts and restricts execution', async () => {
  const legacy = { ...pending(1, 0, 549), id: 'original' }
  delete legacy.blush
  delete legacy.gloss
  await db.query('INSERT INTO lumi_checkout.receipts VALUES ($1,$2,$3)',
    [shop, 'order:' + legacy.ref, JSON.stringify(legacy)])
  await db.exec(magicOrderSql())
  assert.deepEqual(await receipt(legacy.ref), legacy)
  assert.equal(await claim(legacy.ref), null)
  const checkout = new Checkout(new Ledger(db, shop, { saveOrders: true }), {
    lookup: async id => ({ id, phone: customer.phone, cod: 549, status: 2 }),
  })
  const tracked = await as(db, 'lumi_checkout_app', null, () =>
    checkout.track({ ref: legacy.ref, phone: customer.phone }))
  assert.deepEqual([tracked.blush, tracked.gloss, tracked.shipping, tracked.total], [1, 0, 0, 549])
  for (const role of ['anon', 'authenticated', 'lumi_checkout_app', 'service_role']) {
    const rights = await one(`SELECT
      has_function_privilege($1, 'lumi_checkout.magic_order_prices(jsonb)', 'execute') AS prices,
      has_function_privilege($1, 'lumi_checkout.save_magic_order(text,uuid,jsonb,jsonb)', 'execute') AS save,
      has_function_privilege($1, 'public.lumi_claim_magic_order(text)', 'execute') AS claim`, [role])
    assert.deepEqual(rights, { prices: false, save: role === 'lumi_checkout_app', claim: role === 'service_role' })
  }
})
