import test, {before, after} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {PGlite} from '@electric-sql/pglite'
import {Ledger} from '../server/ledger.js'
import {SupabasePOS} from '../server/pos-bridge.js'
import {posHandler} from '../supabase/functions/lumi-pos/handler.js'
import {Checkout} from '../worker/checkout.js'
import {Simulation} from '../worker/simulation.js'

const db = new PGlite()
const sql = path => readFileSync(new URL('../'+path,import.meta.url),'utf8')
const shop = '1022143038'
const customer = {
  name:'TEST ONLY', phone:'09000000000', address_line:'123 Sample Street', landmark:'Gate 2',
  province_id:'00', district_id:'01', commune_id:'001',
}
const order = (blush,gloss) => ({key:crypto.randomUUID(),method:'cod',blush,gloss,customer})

// Exercise the authenticated bridge and POS function in-process, with no network.
function bridge(pos, claimFn=claim) {
  const token='a'.repeat(64)
  const handler=posHandler({token,pos,claim:claimFn})
  return new SupabasePOS({
    LUMI_POS_URL:'https://abcdefghijklmnopqrst.supabase.co/functions/v1/lumi-pos', LUMI_POS_TOKEN:token,
  },(url,opts)=>handler(new Request(url,opts)))
}

function mockPOS() {
  const pos=new Simulation({get:()=>200})
  pos.catalog=async()=>({stock:200,glossStock:42,scale:100,unit:419})
  return pos
}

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

test('invalid baskets and unrepresentable POS amounts never consume the claim',async()=>{
  const pos=mockPOS()
  const ref='KL-1234567890ABCDEF'
  let claims=0
  const client=bridge(pos,async()=>{claims++;return null})
  for (const counts of [[],[0,0],[-1,1],[1,4],[4,1],[1,0.5],['1',1]]) {
    await assert.rejects(client.dispatchSaved(ref,...counts))
  }
  const catalog=await pos.catalog()
  pos.catalog=async()=>({...catalog,stock:0})
  await assert.rejects(client.dispatchSaved(ref,1,1))
  pos.catalog=async()=>({...catalog,scale:1})
  await assert.rejects(client.dispatchSaved(ref,1,2))
  assert.equal(claims,0)
})

test('dispatch rejects a claimed basket differing from the preflight quantities or total',async()=>{
  const pos=mockPOS()
  const saved={ref:'KL-1234567890ABCDEF',blush:1,gloss:1,qty:2,total:619,customer}
  let attempts=0, calls=0
  pos.create=async()=>{calls++;return {id:'1',status:0,cod:619}}
  const changes=[{ref:'KL-FFFFFFFFFFFFFFFF'},{blush:0,gloss:2,total:578},{qty:1},{total:708}]
  for (const change of changes) {
    const client=bridge(pos,async()=>{attempts++;return {...saved,...change}})
    await assert.rejects(client.dispatchSaved(saved.ref,1,1))
  }
  assert.equal(attempts,changes.length)
  assert.equal(calls,0)
})

for (const [blush,gloss,total,shipping,blushUnit=419] of [
  [1,0,419,0], [2,0,838,0], [0,1,369,80], [0,2,578,0],
  [1,1,619,0], [1,2,908,0], [2,1,1038,0], [2,2,1238,0],
  [3,0,1257,0], [0,3,867,0], [1,3,1197,0,330], [2,3,1527,0,330],
  [3,1,1457,0], [3,2,1657,0], [3,3,1857,0],
]) {
  test('Supabase saves the ₱'+total+' order before dispatch and retries do not reserve stock twice', async()=>{
    const body=order(blush,gloss)
    const qty=blush+gloss
    const pos=mockPOS()
    let calls=0, saved, first, second, sent
    pos.create=async input=>{
      calls++
      sent=input
      return {id:String(100+qty),status:0,cod:total}
    }
    const client=bridge(pos,async ref=>{
      saved=await queryAs('owner',`
        SELECT o.customer_name, o.customer_phone, o.status, o.payment_method, o.subtotal::int,
               o.total::int, o.shipping_fee::int, i.product_slug, i.quantity, i.line_total::int,
               (i.unit_price*100)::int AS unit_cents, i.stock_reserved, e.status AS event
          FROM public.orders o JOIN public.order_items i ON i.order_id=o.id
          JOIN public.order_events e ON e.order_id=o.id WHERE o.order_no=$1 ORDER BY i.position`,[ref])
      first=await claim(ref)
      second=await claim(ref)
      return first
    })
    const receipt=await submit(body,client)
    const common={
      customer_name:customer.name, customer_phone:customer.phone, status:'new', payment_method:'cod',
      total, subtotal:total-shipping, shipping_fee:shipping, stock_reserved:false, event:'new',
    }
    const glossTotal=total-shipping-blush*blushUnit
    assert.deepEqual(saved,[
      blush && {...common,product_slug:'magic-blush',quantity:blush,line_total:blush*blushUnit,unit_cents:blushUnit*100},
      gloss && {...common,product_slug:'magic-lip-gloss',quantity:gloss,line_total:glossTotal,unit_cents:glossTotal*100/gloss},
    ].filter(Boolean))
    assert.deepEqual(first,{
      ref:receipt.order_no,blush,gloss,qty,total,
      customer:{...customer,province:'Metro Manila',city:'Quezon City',barangay:'Bagumbayan'},
    })
    assert.deepEqual(sent,{...first,catalog:await pos.catalog()})
    assert.equal(second,null)
    assert.deepEqual(await submit(body,client),receipt)
    assert.equal(calls,1)
    assert.equal(await claim(receipt.order_no),null)
    const [{entry}]=await queryAs('owner','SELECT entry FROM lumi_checkout.receipts WHERE shop=$1 AND ref=$2',
      [shop,'order:'+receipt.order_no])
    assert.equal(entry.id,String(100+qty))
    assert.doesNotMatch(JSON.stringify(entry),/TEST ONLY|09000000000|Sample Street|Gate 2/)
  })
}

test('a lost POS reply keeps one saved order pending until reconciliation',async()=>{
  const body=order(1,2)
  const pos=mockPOS()
  const client=bridge(pos)
  let calls=0, sent
  pos.create=async input=>{
    calls++
    sent=input
    throw new Error('response lost')
  }
  await assert.rejects(submit(body,client),{code:'pending'})
  assert.equal(sent.total,908)
  assert.equal(await claim(sent.ref),null)
  await assert.rejects(submit(body,client),{code:'pending'})
  pos.findReceipt=async(entry,phone)=>{
    assert.equal(phone,customer.phone)
    assert.deepEqual(entry,{ref:sent.ref,blush:1,gloss:2,qty:3,total:908,scale:100})
    return {id:'103',status:0,cod:908}
  }
  assert.equal((await submit(body,client)).order_no,sent.ref)
  assert.equal(calls,1)
  assert.equal(await claim(sent.ref),null)
})

test('same-key retry resumes dispatch after stock recovers without an early claim',async()=>{
  const body=order(1,1)
  const pos=mockPOS()
  const catalog=await pos.catalog()
  let checks=0, claims=0, calls=0
  pos.catalog=async()=>{
    checks++
    return checks===2 ? {...catalog,glossStock:0} : catalog
  }
  const client=bridge(pos,async ref=>{claims++;return claim(ref)})
  pos.create=async saved=>{
    calls++
    return {id:'104',status:0,cod:saved.total}
  }
  await assert.rejects(submit(body,client),{code:'pending'})
  await assert.rejects(submit({...body,blush:0,gloss:2},client),{code:'pending'})
  assert.equal(claims,0)
  assert.equal(calls,0)
  const result=await submit(body,client)
  assert.equal(result.total,619)
  assert.deepEqual(await submit(body,client),result)
  assert.equal(claims,1)
  assert.equal(calls,1)
})

test('a failed order item insert rolls back the receipt and admin order before any dispatch',async()=>{
  const body=order(1,1)
  const pos=mockPOS()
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
