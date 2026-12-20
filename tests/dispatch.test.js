import test, {before, after} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {PGlite} from '@electric-sql/pglite'
import {Ledger} from '../server/ledger.js'
import {Checkout} from '../worker/checkout.js'
import {Simulation} from '../worker/simulation.js'

const db = new PGlite()
const sql = path => readFileSync(new URL('../'+path,import.meta.url),'utf8')
const shop = '1022143038'
const customer = {
  name:'TEST ONLY', phone:'09000000000', address_line:'123 Sample Street', landmark:'Gate 2',
  province_id:'00', district_id:'01', commune_id:'001',
}
const order = qty => ({key:crypto.randomUUID(),method:'cod',qty,product:'magic-blush',customer})

before(async()=>{
  // Only the auth.users foreign key and Supabase roles need stand-ins.
  await db.exec(`
    CREATE SCHEMA auth;
    CREATE TABLE auth.users (id uuid PRIMARY KEY);
    CREATE ROLE anon;
    CREATE ROLE authenticated;
    CREATE ROLE service_role;
  `)
  await db.exec(sql('supabase/migrations/20261011000001_schema.sql'))
  for (const name of ['checkout','checkout-role','save-magic-order','claim-magic-order']) {
    await db.exec(sql('database/'+name+'.sql'))
  }
  await db.exec('SET ROLE lumi_checkout_app')
})
after(async()=>{await db.close()})

async function queryAs(role, query, values=[]) {
  await db.exec(role === 'owner' ? 'RESET ROLE' : 'SET ROLE '+role)
  try { return (await db.query(query,values)).rows }
  finally { await db.exec('SET ROLE lumi_checkout_app') }
}

const claim = async ref => (await queryAs('service_role',
  'SELECT public.lumi_claim_magic_order($1) AS payload',[ref]))[0].payload

function submit(body, pos) {
  // Each attempt gets a fresh handler, as on a cold function start.
  const ledger = new Ledger(db,shop,{saveOrders:true})
  return ledger.withShopLock(()=>new Checkout(ledger,pos).submit(body))
}

test('only the POS service can claim an order, and the checkout cannot read customer tables', async()=>{
  for (const role of ['anon','authenticated','lumi_checkout_app']) {
    await assert.rejects(queryAs(role,'SELECT public.lumi_claim_magic_order($1)',
      ['KL-1234567890ABCDEF']),{code:'42501'})
    await assert.rejects(queryAs(role,'SELECT * FROM public.orders'),{code:'42501'})
  }
  for (const role of ['anon','authenticated']) {
    await assert.rejects(queryAs(role,'SELECT * FROM lumi_checkout.receipts'),{code:'42501'})
  }
})

for (const [qty,total] of [[1,549],[2,1000]]) {
  test('Supabase saves the ₱'+total+' order before dispatch and retries do not reserve stock twice', async()=>{
    const body = order(qty)
    const pos = new Simulation({get:()=>200})
    let calls=0, saved, first, second
    pos.create=async ({ref})=>{
      calls++
      saved=await queryAs('owner',`
        SELECT o.customer_name, o.customer_phone, o.status, o.payment_method, o.total::int, o.shipping_fee::int,
               i.product_slug, i.quantity, i.line_total::int, i.stock_reserved, e.status AS event
          FROM public.orders o JOIN public.order_items i ON i.order_id=o.id
          JOIN public.order_events e ON e.order_id=o.id WHERE o.order_no=$1`,[ref])
      first=await claim(ref)
      second=await claim(ref)
      return {id:String(100+qty),status:0,cod:total}
    }
    const receipt=await submit(body,pos)
    assert.deepEqual(saved,[{
      customer_name:customer.name, customer_phone:customer.phone, status:'new', payment_method:'cod',
      total, shipping_fee:0, product_slug:'magic-blush', quantity:qty, line_total:total,
      stock_reserved:false, event:'new',
    }])
    assert.equal(first.ref,receipt.order_no)
    assert.equal(first.qty,qty)
    assert.equal(first.total,total)
    assert.deepEqual(first.customer,{...customer,province:'Metro Manila',city:'Quezon City',barangay:'Bagumbayan'})
    assert.equal(second,null)
    assert.deepEqual(await submit(body,pos),receipt)
    assert.equal(calls,1)
    assert.equal(await claim(receipt.order_no),null)
    const [{entry}]=await queryAs('owner','SELECT entry FROM lumi_checkout.receipts WHERE shop=$1 AND ref=$2',
      [shop,'order:'+receipt.order_no])
    assert.equal(entry.id,String(100+qty))
    assert.doesNotMatch(JSON.stringify(entry),/TEST ONLY|09000000000|Sample Street|Gate 2/)
  })
}

test('a lost POS reply keeps one saved order pending until reconciliation',async()=>{
  const body=order(2)
  const pos=new Simulation({get:()=>200})
  let calls=0, sent
  pos.create=async ({ref})=>{
    calls++
    sent=await claim(ref)
    throw new Error('response lost')
  }
  await assert.rejects(submit(body,pos),{code:'pending'})
  assert.equal(sent.total,1000)
  assert.equal(await claim(sent.ref),null)
  await assert.rejects(submit(body,pos),{code:'pending'})
  pos.findReceipt=async()=>({id:'103',status:0,cod:1000})
  assert.equal((await submit(body,pos)).order_no,sent.ref)
  assert.equal(calls,1)
  assert.equal(await claim(sent.ref),null)
})

test('same-key retry resumes an interrupted call before the function claimed the order',async()=>{
  const body=order(1)
  const pos=new Simulation({get:()=>200})
  let calls=0
  pos.create=async()=>{throw Error('function unreachable')}
  pos.dispatchSaved=async ref=>{
    calls++
    const saved=await claim(ref)
    return {id:'104',status:0,cod:saved.total}
  }
  await assert.rejects(submit(body,pos),{code:'pending'})
  await assert.rejects(submit({...body,qty:2},pos),{code:'pending'})
  assert.equal(calls,0)
  const result=await submit(body,pos)
  assert.equal(result.total,549)
  assert.deepEqual(await submit(body,pos),result)
  assert.equal(calls,1)
})

test('a failed order item insert rolls back the receipt and admin order before any dispatch',async()=>{
  const body=order(1)
  const pos=new Simulation({get:()=>200})
  let calls=0
  pos.create=async()=>{ calls++ }
  const counts=()=>queryAs('owner',`SELECT
    (SELECT count(*) FROM public.orders) AS orders,
    (SELECT count(*) FROM lumi_checkout.receipts) AS receipts`)
  const beforeFailure=await counts()
  await queryAs('owner','ALTER TABLE public.order_items ADD CONSTRAINT force_failure CHECK (false) NOT VALID')
  try { await assert.rejects(submit(body,pos)) }
  finally { await queryAs('owner','ALTER TABLE public.order_items DROP CONSTRAINT force_failure') }
  assert.equal(calls,0)
  assert.deepEqual(await counts(),beforeFailure)
})
