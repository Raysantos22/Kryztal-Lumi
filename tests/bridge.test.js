import test from 'node:test'
import assert from 'node:assert/strict'
import { SupabasePOS } from '../server/pos-bridge.js'
import { posHandler } from '../supabase/functions/lumi-pos/handler.js'

const token='a'.repeat(64)
const url='https://abcdefghijklmnopqrst.supabase.co/functions/v1/lumi-pos'
const env={LUMI_POS_URL:url,LUMI_POS_TOKEN:token}
const ref='KL-1234567890ABCDEF'

test('only the authenticated server can request a saved order',async()=>{
  const handler=posHandler({token,claim:assert.fail,pos:{catalog:assert.fail}})
  const request=authorization=>new Request(url,{method:'POST',headers:{authorization}})
  assert.equal((await handler(request(''))).status,401)
  assert.equal((await handler(request('Bearer '+'b'.repeat(64)))).status,401)
  assert.equal((await handler(request('Bearer '+token))).status,415)
  assert.throws(()=>new SupabasePOS({...env,LUMI_POS_URL:'https://example.org/functions/v1/lumi-pos'}))
})

test('the bridge sends a reference and uses only the saved recipient and price',async()=>{
  let calls=0,claimed=false
  const saved={ref,customer:{name:'From database'},blush:1,gloss:1,qty:2,total:619}
  const catalog={stock:50,glossStock:20,scale:100,unit:419,warehouseId:'internal'}
  const pos={
    catalog:async()=>catalog,
    create:async input=>{
      calls++
      assert.deepEqual(input,{...saved,catalog})
      return {id:'12',status:0,cod:619}
    },
  }
  const handler=posHandler({token,pos,claim:async id=>{
    if (claimed || id!==ref) return null
    claimed=true
    return saved
  }})
  const bridge=new SupabasePOS(env,(url,opts)=>{
    const body=JSON.parse(opts.body)
    if (body.action==='create') assert.deepEqual(Object.keys(body).sort(),['action','blush','gloss','ref'])
    return handler(new Request(url,opts))
  })
  assert.deepEqual(await bridge.catalog(),{stock:50,glossStock:20,scale:100,unit:419})
  await assert.rejects(bridge.create({ref:'KL-0000000000000000',blush:1,gloss:1}))
  assert.equal(calls,0)
  const result=await bridge.create({ref,blush:1,gloss:1,customer:{name:'Browser'},qty:1,total:1})
  assert.equal(result.cod,619)
  await assert.rejects(bridge.dispatchSaved(ref,1,1))
  assert.equal(calls,1)
})
