import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {PGlite} from '@electric-sql/pglite'
import {Ledger} from '../server/ledger.js'
import {receiveOrder} from '../server/webhook.js'

test('only authenticated, newer updates to the same shop, reference and POS ID reach a confirmed receipt',async t=>{
  const db = new PGlite()
  t.after(()=>db.close())
  await db.exec(readFileSync(new URL('../database/checkout.sql',import.meta.url),'utf8'))
  await db.exec(readFileSync(new URL('../database/checkout-role.sql',import.meta.url),'utf8'))
  await db.exec('SET ROLE lumi_checkout_app')
  const ledger=new Ledger(db,'123')
  const ref='KL-0123456789ABCDEF', key='order:'+ref
  const entry={ref,fingerprint:'test',qty:1,total:549}
  await ledger.withShopLock(()=>ledger.put(key,entry))
  const secret=crypto.randomUUID()
  const post=async(changes={},token=secret)=>{
    const order={shop_id:123,system_id:987,custom_id:ref,status:2,updated_at:'2026-02-01T00:00:00Z',...changes}
    const req=new Request('https://example.test/api/pancake',{method:'POST',
      headers:{'x-lumi-webhook':token,'content-type':'application/json'},body:JSON.stringify({data:order})})
    return (await receiveOrder(req,ledger,secret)).status
  }
  assert.equal(await post({},'bad'),401)
  await post()
  assert.deepEqual(await ledger.get(key),entry)
  await ledger.put(key,{...entry,id:'987',status:0})
  await post({shop_id:456})
  await post({system_id:123})
  assert.equal((await ledger.get(key)).status,0)
  assert.equal(await post(),204)
  await post({status:6})
  await post({updated_at:'2026-01-01T00:00:00Z',status:1})
  assert.equal((await ledger.get(key)).status,2)
})
