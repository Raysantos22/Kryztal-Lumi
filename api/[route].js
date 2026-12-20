import { receiveOrder } from '../server/webhook.js'
import { openDatabase } from '../server/database.js'
import { Checkout } from '../worker/checkout.js'
import { checkoutMode } from '../worker/mode.js'
import { SupabasePOS } from '../server/pos-bridge.js'
import selected from '../worker/selection.json' with { type:'json' }
import { Ledger } from '../server/ledger.js'
import { handle, closed } from '../server/http.js'

let pool

export default {
  async fetch(request) {
    const env=process.env
    try {
      if (env.VERCEL_ENV!=='production' || checkoutMode(new URL(request.url),env,selected)!=='live' ||
          !env.CHECKOUT_DATABASE_URL) return closed()
      pool ??= openDatabase(env.CHECKOUT_DATABASE_URL)
      const ledger=new Ledger(pool,selected.shop,{saveOrders:true})
      if (new URL(request.url).pathname==='/api/pancake')
        return await receiveOrder(request,ledger,env.PANCAKE_WEBHOOK_SECRET)
      const pos=new SupabasePOS(env)
      return await handle(request,new Checkout(ledger,pos),ledger)
    } catch { return closed() }
  },
}
