import { CheckoutError } from '../worker/checkout.js'
import { orderLimit } from '../src/lib/pricing.js'

const respond = (data,status=200) => Response.json(data,{
  status,headers:{'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'},
})
export const closed = () => respond({message:'Checkout is temporarily unavailable. Please try again later.'},503)

export async function handle(request,service,ledger) {
  const url = new URL(request.url)
  const q = url.searchParams
  const route = request.method + ' ' + url.pathname
  try {
    if (route === 'GET /api/catalog') {
      const {stock,glossStock} = await service.pos.catalog()
      return respond({stock,glossStock,preview:service.preview})
    }
    if (route === 'GET /api/locations')
      return respond(await service.locations(q.get('level'),q.get('province'),q.get('city')))
    if (route !== 'POST /api/orders' && route !== 'POST /api/track') return respond({message:'Not found.'},404)
    if (request.headers.get('origin') !== url.origin || !/^application\/json($|;)/i.test(request.headers.get('content-type') || ''))
      return respond({message:'Invalid checkout request.'},403)
    const size = Number(request.headers.get('content-length') || Infinity)
    if (!Number.isSafeInteger(size) || size<0 || size>4096)
      return respond({message:'Please shorten your delivery details.'},413)
    let body
    try {
      const data = await request.arrayBuffer()
      if (data.byteLength>4096) return respond({message:'Please shorten your delivery details.'},413)
      body=JSON.parse(new TextDecoder().decode(data))
    } catch {return respond({message:'Invalid request.'},400)}
    if (!await ledger.allow(request.headers.get('x-vercel-forwarded-for') || 'unknown'))
      return respond({message:'Please wait a minute before trying again.'},429)
    if (route.endsWith('/track')) return respond(await service.track(body))
    const limit = orderLimit(service.preview)
    if (body?.blush > limit || body?.gloss > limit)
      return respond({message:`Choose up to ${limit} of each product.`},422)
    return respond(await ledger.withShopLock(()=>service.submit(body)),201)
  } catch (error) {
    if (error instanceof CheckoutError) return respond({message:error.message,code:error.code},error.status)
    return closed()
  }
}
