// Server only. The shop can request dispatch by reference, with counts to verify before claim. No
// customer details, prices or product IDs are taken from this request.
export class SupabasePOS {
  #url
  #token
  #send
  constructor(env,send=fetch) {
    const url=env.LUMI_POS_URL
    const token=env.LUMI_POS_TOKEN
    if (!/^https:\/\/[a-z0-9]{20}\.supabase\.co\/functions\/v1\/lumi-pos$/.test(url) ||
        !/^[a-f0-9]{64}$/.test(token)) throw Error('POS bridge configuration missing')
    this.#url=url
    this.#token=token
    this.#send=send
  }
  async #call(action,params={}) {
    const send=this.#send
    const response=await send(this.#url,{
      method:'POST',redirect:'error',cache:'no-store',
      headers:{'Content-Type':'application/json','Authorization':'Bearer '+this.#token},
      body:JSON.stringify({action,...params}),
      signal:AbortSignal.timeout(action==='create'?22000:12000),
    })
    if (!response.ok) throw Error('Could not verify POS result')
    return (await response.json()).result
  }
  catalog() {return this.#call('catalog')}
  locations(level,province,city) {return this.#call('locations',{level,province,city})}
  create({ref,blush,gloss}) {return this.dispatchSaved(ref,blush,gloss)}
  dispatchSaved(ref,blush,gloss) {return this.#call('create',{ref,blush,gloss})}
  findReceipt({ref,blush,gloss,qty,total,scale},phone) {
    return this.#call('findReceipt',{entry:{ref,blush,gloss,qty,total,scale},phone})
  }
  lookup(id,scale) {return this.#call('lookup',{id,scale})}
}
