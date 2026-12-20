import { Pancake } from '../../../worker/pancake.js'
import selected from '../../../worker/selection.json' with {type:'json'}
import { posHandler } from './handler.js'

const pos=new Pancake({
  PANCAKE_SHOP_ID:selected.shop, PANCAKE_WAREHOUSE_ID:selected.warehouse,
  PANCAKE_VARIATION_ID:selected.variation, PANCAKE_GLOSS_VARIATION_ID:selected.glossVariation,
  PANCAKE_API_KEY:Deno.env.get('LUMI_PANCAKE_API_KEY'),
})

// Only this server can claim a saved storefront order. An ambiguous POS
// response is reconciled by reference, without issuing a second POST.
async function claim(ref:string) {
  const key=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  const url=Deno.env.get('SUPABASE_URL')
  if(!url || !key) throw Error('Missing database configuration')
  const response=await fetch(url+'/rest/v1/rpc/lumi_claim_magic_order',{
    method:'POST',redirect:'error',signal:AbortSignal.timeout(4500),
    headers:{'Content-Type':'application/json',apikey:key,Authorization:'Bearer '+key},
    body:JSON.stringify({p_ref:ref}),
  })
  if(!response.ok) throw Error('Could not claim order')
  return response.json()
}

Deno.serve(posHandler({token:Deno.env.get('LUMI_POS_TOKEN'),pos,claim}))
