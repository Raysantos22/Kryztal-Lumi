import assert from 'node:assert/strict'
import test from 'node:test'
import {checkoutMode} from '../worker/mode.js'
import {selectCatalog} from '../worker/selection.js'
const shop='1022143038'
const warehouse = {id:'wh-1',name:'Default warehouse'}
const product = {id:'v-1',sku:'prry6wvb',productCode:'KL-MAGIC-BLUSH',name:'Kryztal Lumi Magic Blush Lip Balm',price:419}
const gloss = {id:'v-2',sku:'KL-GLOSS-01',productCode:'KL-MAGIC-GLOSS',name:'Kryztal Lumi Magic Lip Gloss',price:289}
const rows = {shops:[{id:shop,name:'KRYZTAL LUMI'}],warehouses:[warehouse],variations:[product,gloss]}
const ids={shop,warehouse:warehouse.id,variation:product.id,glossVariation:gloss.id}
test('matches only the intended shop, warehouse and specific priced item',()=>{
  assert.deepEqual(selectCatalog(rows,shop),ids)
  assert.throws(()=>selectCatalog(rows,'999'))
  assert.throws(()=>selectCatalog({...rows,warehouses:[warehouse,warehouse]},shop))
  assert.throws(()=>selectCatalog({...rows,variations:[product,product,gloss]},shop))
  for(const patch of [{price:899},{sku:'other'},{name:'Different Magic Blush'},{productCode:'other'}]){
    assert.throws(()=>selectCatalog({...rows,variations:[{...product,...patch},gloss]},shop))
  }
})
test('only production with a shop credential and verified item may use POS',()=>{
  const url=new URL('https://kryztallumi.store')
  const env={MODE:'live', LUMI_POS_TOKEN:'a'.repeat(64),LUMI_POS_URL:'https://example.supabase.co/functions/v1/lumi-pos'}
  assert.equal(checkoutMode(url,env,ids),'live')
  for(const changes of [{MODE:'simulation'},{MODE:'closed'},{LUMI_POS_TOKEN:''},{LUMI_POS_TOKEN:'bad'},{LUMI_POS_URL:''}]){
    assert.equal(checkoutMode(url,{...env,...changes},ids),'closed')
  }
  for(const changes of [{shop:'999'},{warehouse:''},{variation:''},{glossVariation:''},{glossVariation:product.id}]){
    assert.equal(checkoutMode(url,env,{...ids,...changes}),'closed')
  }
  for(const invalid of ['http://kryztallumi.store','https://localhost','https://example.test']){
    assert.equal(checkoutMode(new URL(invalid),env,ids),'closed')
  }
  assert.equal(checkoutMode(new URL('http://127.0.0.1:8787'),{MODE:'simulation'},{}),'simulation')
})
