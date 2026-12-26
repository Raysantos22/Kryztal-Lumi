import test, {before,after} from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { PGlite } from '@electric-sql/pglite'
import { Ledger } from '../server/ledger.js'
import { handle } from '../server/http.js'
import { stockedProducts } from '../src/content/store.js'
import { Checkout } from '../worker/checkout.js'
import { Simulation } from '../worker/simulation.js'
import { databaseOptions } from '../server/database.js'
import { X509Certificate } from 'node:crypto'
import endpoint from '../api/[route].js'

const db=new PGlite()
const schema=readFileSync(new URL('../database/checkout.sql',import.meta.url),'utf8')
const grants=readFileSync(new URL('../database/checkout-role.sql',import.meta.url),'utf8')
before(async()=>{
  await db.exec(schema)
  await db.exec(schema)
  await db.exec(grants)
  await db.exec('SET ROLE lumi_checkout_app')
})
after(async()=>{await db.close()})
const order=()=>({
  key:crypto.randomUUID(),method:'cod',blush:1,gloss:0,
  customer:{name:'TEST ONLY',phone:'09000000000',address_line:'123 Sample Street',
    province_id:'00',district_id:'01',commune_id:'001'},
})

function fixture() {
  const shop=crypto.randomUUID()
  const data = new Map()
  const pos = new Simulation({get:key=>data.get(key),put:changes=>{
    for (const [k,v] of Object.entries(changes)) data.set(k,v)
  }})
  const instance = () => {
    const ledger = new Ledger(db,shop)
    const checkout = new Checkout(ledger,pos,true)
    return {ledger,checkout,submit:body=>ledger.withShopLock(()=>checkout.submit(body))}
  }
  return {shop,data,pos,instance}
}

test('database TLS verifies Supabase poolers and ignores URL overrides',()=>{
  const url='postgresql://user:password@region.pooler.supabase.com:6543/postgres'
  const options=databaseOptions(url+'?sslmode=disable&sslcert=bad')
  assert.equal(options.connectionString,url)
  assert.equal(options.ssl.rejectUnauthorized,true)
  const root=new X509Certificate(options.ssl.ca)
  assert.equal(root.ca,true)
  assert.match(root.subject,/CN=Supabase Root/)
  const other=databaseOptions(url.replace('supabase.com','supabase.com.example.org'))
  assert.deepEqual(other.ssl,{rejectUnauthorized:true})
  assert.throws(()=>databaseOptions('https://example.org'))
})

test('the checkout role cannot delete receipts, change their identity, or modify the schema',async()=>{
  for (const sql of [
    'DELETE FROM lumi_checkout.receipts WHERE false',
    'UPDATE lumi_checkout.receipts SET ref=ref WHERE false',
    'CREATE TABLE lumi_checkout.forbidden (id int)',
  ]) await assert.rejects(db.query(sql), {code:'42501'})
})

test('independent instances cannot sell the last unit twice, and a retry keeps the original receipt',async()=>{
  const {data,instance,pos,shop}=fixture()
  data.set('test-stock',1)
  const first=order()
  let release,notify
  const gate=new Promise(r=>{release=r})
  const entered=new Promise(r=>{notify=r})
  const write=pos.create.bind(pos)
  pos.create=async info=>{notify(); await gate; return write(info)}
  const pending=instance().submit(first)
  await entered
  try {
    await assert.rejects(instance().submit(order()),{code:'busy'})
    await assert.rejects(instance().submit(first),{code:'busy'})
  } finally { release() }
  const receipt=await pending
  assert.deepEqual(await instance().submit(first),receipt)
  assert.equal(data.get('test-stock'),0)
  await assert.rejects(instance().submit(order()),{code:'out_of_stock'})
  await assert.rejects(instance().submit({...first,blush:2}),{code:'pending'})
  const {rows}=await db.query('SELECT entry FROM lumi_checkout.receipts WHERE shop=$1',[shop])
  assert.equal(rows.length,1)
  assert.doesNotMatch(JSON.stringify(rows),/TEST ONLY|09000000000|Sample Street/)
})

test('an ambiguous POS response survives a function restart without another write',async()=>{
  const {instance,pos}=fixture()
  const input=order()
  let calls=0
  pos.create=async()=>{ calls++; throw Error('timeout') }
  await assert.rejects(instance().submit(input),{code:'pending'})
  await assert.rejects(instance().submit(input),{code:'pending'})
  pos.findReceipt=async()=>({id:'1',cod:419,status:0})
  assert.equal((await instance().submit(input)).total,419)
  assert.equal((await instance().submit(input)).total,419)
  assert.equal(calls,1)
})

test('a lost lease or failing database prevents a POS write',async()=>{
  const {shop,instance,pos}=fixture()
  let calls=0
  pos.create=async()=>{calls++}
  const original=pos.catalog.bind(pos)
  pos.catalog=async()=>{
    await db.query('DELETE FROM lumi_checkout.leases WHERE shop=$1',[shop])
    return original()
  }
  await assert.rejects(instance().submit(order()),{code:'pending'})
  const down=new Ledger({query:async()=>{throw Error('offline')}},shop)
  await assert.rejects(down.withShopLock(()=>new Checkout(down,pos).submit(order())),/offline/)
  assert.equal(calls,0)
})

test('rate limits span instances, expire and never include the source IP',async()=>{
  const {instance}=fixture()
  for (let i=0;i<15;i++) assert.ok(await instance().ledger.allow('192.0.2.1'))
  assert.equal(await instance().ledger.allow('192.0.2.1'),false)
  assert.equal(await instance().ledger.allow('192.0.2.2'),true)
  const {rows}=await db.query('SELECT token FROM lumi_checkout.limits')
  assert.ok(rows.every(r=>/^[a-f0-9]{64}$/.test(r.token)))
  // Only the fixture owner can backdate the expiry to simulate time passing.
  await db.exec('RESET ROLE')
  try { await db.query("UPDATE lumi_checkout.limits SET expires=now()-interval '1 minute'") }
  finally { await db.exec('SET ROLE lumi_checkout_app') }
  assert.ok(await instance().ledger.allow('192.0.2.3'))
  assert.equal((await db.query('SELECT token FROM lumi_checkout.limits')).rows.length,1)
})

test('live catalog and order endpoint stay within the deployed two-unit limit',async()=>{
  const stock={stock:20,glossStock:20}
  assert.deepEqual(stockedProducts({...stock,preview:false}).map(p=>p.max_per_order),[2,2])
  assert.deepEqual(stockedProducts({...stock,preview:true}).map(p=>p.max_per_order),[3,3])
  for (const kind of ['blush','gloss']) {
    const body=JSON.stringify({...order(),[kind]:3})
    const request=new Request('https://test.vercel.app/api/orders',{method:'POST',body,
      headers:{'content-type':'application/json','content-length':String(body.length),origin:'https://test.vercel.app'}})
    const response=await handle(request,{preview:false},{allow:async()=>true})
    assert.equal(response.status,422)
  }
})

test('preview cannot connect to live checkout, cross-origin and oversized submissions fail',async()=>{
  const {instance}=fixture()
  const {ledger,checkout}=instance()
  const url='https://test.vercel.app/api/orders'
  const request=(headers={})=>new Request(url,{method:'POST',body:JSON.stringify(order()),
    headers:{'content-type':'application/json','content-length':'300','origin':'https://test.vercel.app',...headers}})
  assert.equal((await endpoint.fetch(request())).status,503)
  assert.equal((await handle(request({origin:'https://other.test'}),checkout,ledger)).status,403)
  assert.equal((await handle(request({'content-length':'5000'}),checkout,ledger)).status,413)
  assert.equal((await handle(request({'content-type':'text/plain'}),checkout,ledger)).status,403)
  const ok=await handle(request(),checkout,ledger)
  assert.equal(ok.status,201)
  assert.match(ok.headers.get('cache-control'),/no-store/)
})
