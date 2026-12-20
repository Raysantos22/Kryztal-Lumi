// Loopback-only test server. No credential, POS network or external database.
import { readFileSync } from 'node:fs'
import { preview } from 'vite'
import { PGlite } from '@electric-sql/pglite'
import { Ledger } from '../server/ledger.js'
import { Checkout } from '../worker/checkout.js'
import { Simulation } from '../worker/simulation.js'
import { handle } from '../server/http.js'

const db = new PGlite()
await db.exec(readFileSync(new URL('../database/checkout.sql',import.meta.url),'utf8'))
await db.exec(readFileSync(new URL('../database/checkout-role.sql',import.meta.url),'utf8'))
await db.exec('SET ROLE lumi_checkout_app')
const mockStore = new Map()
const pos = new Simulation({get:key=>mockStore.get(key),put:items=>{
  for (const [key,value] of Object.entries(items)) mockStore.set(key,value)
}})
const headers = JSON.parse(readFileSync('vercel.json','utf8')).headers[0].headers
const host='127.0.0.1:8791'
await preview({configFile:false,envDir:false,preview:{
  host:'127.0.0.1',port:8791,strictPort:true,open:false,cors:false,
  headers:Object.fromEntries(headers.map(({key,value})=>[key,value])),
},plugins:[{
  name:'local-checkout',
  configurePreviewServer(server) {
    server.middlewares.use(async(req,res,next)=>{
      if (req.headers.host!==host) {res.writeHead(403).end();return}
      if (!req.url.startsWith('/api/')) return next()
      try {
        const request=new Request('http://'+host+req.url,{
          method:req.method,headers:req.headers,
          ...(req.method==='POST' ? {body:req,duplex:'half'} : {}),
        })
        const ledger=new Ledger(db,'simulation')
        const result=await handle(request,new Checkout(ledger,pos,true),ledger)
        res.writeHead(result.status,Object.fromEntries(result.headers))
        res.end(await result.text())
      } catch {res.writeHead(500).end()}
    })
  },
}]})
console.log('Local simulation at http://'+host+'/')
