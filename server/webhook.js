import { timingSafeEqual } from 'node:crypto'

const reply = status => new Response(null, {status,headers:{'Cache-Control':'no-store'}})

// Only order-status notifications from Pancake. Never creates an order, marks
// a pending order paid, or stores the customer data in a webhook payload.
export async function receiveOrder(request,ledger,secret) {
  if(request.method!=='POST' || !secret || secret.length<32) return reply(404)
  const token=Buffer.from(request.headers.get('x-lumi-webhook') || '')
  const expected=Buffer.from(secret)
  if(token.length!==expected.length || !timingSafeEqual(token,expected)) return reply(401)
  if(!/^application\/json\b/i.test(request.headers.get('content-type')||'')) return reply(415)
  if(Number(request.headers.get('content-length')) > 512000) return reply(413)
  let event
  try {
    const bytes=await request.arrayBuffer()
    if(bytes.byteLength>512000) return reply(413)
    event=JSON.parse(new TextDecoder().decode(bytes))
  } catch {return reply(400)}
  const data=event?.data ?? event
  const order=data?.order ?? data
  const ref = order?.custom_id || /^Kryztal Lumi · (KL-[0-9A-F]{16})$/.exec(order?.note ?? '')?.[1]
  // Ignore unrelated channels and shops. Confirmed receipts remain authoritative.
  if(String(order?.shop_id ?? data?.shop_id ?? event?.shop_id)!==ledger.shop ||
     !/^KL-[0-9A-F]{16}$/.test(ref)) return reply(204)
  const when=Date.parse(order.updated_at)
  if(!Number.isFinite(when) || !Number.isInteger(order.status) || !/^[1-9]\d*$/.test(order.system_id))
    return reply(422)
  await ledger.recordStatus(ref,String(order.system_id),order.status,when)
  return reply(204)
}
