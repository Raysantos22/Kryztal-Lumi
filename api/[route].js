import { receiveOrder } from '../server/webhook.js'
import { Pool } from 'pg'
import { Checkout } from '../worker/checkout.js'
import { checkoutMode } from '../worker/mode.js'
import { Pancake } from '../worker/pancake.js'
import selected from '../worker/selection.json' with { type:'json' }
import { Ledger } from '../server/ledger.js'
import { handle, closed } from '../server/http.js'

let pool
function database(connectionString) {
  const url = new URL(connectionString)
  if (!['postgres:','postgresql:'].includes(url.protocol)) throw Error('Use a PostgreSQL URL')
  url.search='' // enforce verified TLS, including for provider URLs with sslmode
  connectionString=url.href
  if (!pool) {
    pool = new Pool({connectionString,ssl:{rejectUnauthorized:true},max:3,idleTimeoutMillis:5000,
      connectionTimeoutMillis:3500,query_timeout:5000,allowExitOnIdle:true})
    pool.on('error',()=>console.error('Checkout database connection interrupted'))
  }
  return pool
}

export default {
  async fetch(request) {
    const env=process.env
    try {
      if (env.VERCEL_ENV!=='production' || checkoutMode(new URL(request.url),env,selected)!=='live' ||
          !env.CHECKOUT_DATABASE_URL) return closed()
      const ledger=new Ledger(database(env.CHECKOUT_DATABASE_URL),selected.shop)
      if (new URL(request.url).pathname==='/api/pancake')
        return await receiveOrder(request,ledger,env.PANCAKE_WEBHOOK_SECRET)
      const pos=new Pancake({PANCAKE_SHOP_ID:selected.shop,PANCAKE_WAREHOUSE_ID:selected.warehouse,
        PANCAKE_VARIATION_ID:selected.variation,PANCAKE_API_KEY:env.PANCAKE_API_KEY})
      return await handle(request,new Checkout(ledger,pos),ledger)
    } catch { return closed() }
  },
}
