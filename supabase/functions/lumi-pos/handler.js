import { timingSafeEqual } from 'node:crypto'
import { quote } from '../../../src/lib/pricing.js'
import { canFulfill } from '../../../worker/pancake.js'

const reply=(status,result=null)=>Response.json({result},{status,headers:{'Cache-Control':'no-store'}})
const encode=s=>new TextEncoder().encode(s)

export function posHandler({token,pos,claim}) {
  return async request=>{
    if (request.method!=='POST') return reply(405)
    if (!/^[a-f0-9]{64}$/.test(token)) return reply(503)
    const authorization=encode(request.headers.get('authorization') || '')
    const expected=encode('Bearer '+token)
    if (authorization.length!==expected.length || !timingSafeEqual(authorization,expected)) return reply(401)
    if (!/^application\/json\b/i.test(request.headers.get('content-type') || '')) return reply(415)
    try {
      const bytes=await request.arrayBuffer()
      if (bytes.byteLength>4096) return reply(413)
      const body=JSON.parse(new TextDecoder().decode(bytes))
      switch(body.action) {
        case 'catalog': {
          const {stock,glossStock,scale,unit}=await pos.catalog()
          return reply(200,{stock,glossStock,scale,unit})
        }
        case 'locations': return reply(200,await pos.locations(body.level,body.province,body.city))
        case 'lookup': return reply(200,await pos.lookup(body.id,body.scale))
        case 'findReceipt': return reply(200,await pos.findReceipt(body.entry,body.phone))
        case 'create': {
          const sale=quote(body.blush,body.gloss)
          if (!sale || typeof body.ref!=='string' || !/^KL-[0-9A-F]{16}$/.test(body.ref)) return reply(400)
          // A stock shortage must not consume the one-time dispatch claim.
          const catalog=await pos.catalog()
          if (!canFulfill(catalog,sale)) return reply(409)
          const order=await claim(body.ref)
          if (!order || order.ref!==body.ref || order.blush!==sale.blush || order.gloss!==sale.gloss ||
              order.qty!==sale.qty || order.total!==sale.total || !canFulfill(catalog,sale)) return reply(409)
          return reply(201,await pos.create({...order,catalog}))
        }
        default: return reply(400)
      }
    } catch {
      // Discard provider errors. They can contain credentials or customer data.
      return reply(502)
    }
  }
}
