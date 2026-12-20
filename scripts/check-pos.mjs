// Read-only catalog check. The server key arrives through standard input, never argv.
import {Pancake} from '../worker/pancake.js'
import selected from '../worker/selection.json' with {type:'json'}
import {SINGLE} from '../src/lib/pricing.js'

async function check(){
  let key=''
  for await(const part of process.stdin) {key+=part; if(key.length>300) throw Error()}
  const client=new Pancake({
    PANCAKE_SHOP_ID:selected.shop, PANCAKE_WAREHOUSE_ID:selected.warehouse,
    PANCAKE_VARIATION_ID:selected.variation, PANCAKE_GLOSS_VARIATION_ID:selected.glossVariation, PANCAKE_API_KEY:key.trim(),
  },(url,opts)=>{
    if(opts.method!=='GET' || !url.startsWith('https://pos.pages.fm/api/v1/')) throw Error()
    return fetch(url,opts)
  })
  const {catalog}=await client.inventory()
  const provinces=await client.locations('provinces')
  if (catalog.unit!==SINGLE || !provinces.length) throw Error()
  console.log('Pancake POS verified. Magic Blush PHP '+catalog.unit+', sellable '+catalog.stock+', Magic Lip Gloss PHP '+catalog.glossUnit+', sellable '+catalog.glossStock+
    ', delivery region entries '+provinces.length+'. Read only.')
}
check().catch(()=>{console.error('Pancake catalog check failed. Check access and inventory.');process.exitCode=1})
