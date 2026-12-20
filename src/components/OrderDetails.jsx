import { Package, Truck } from 'lucide-react'
import { StatusBadge } from './ui.jsx'
import { formatDateTime, formatMoney } from '../lib/format.js'
import { product, gloss } from '../content/store.js'
import { ProductPhoto } from './OrderSummary.jsx'

export default function OrderDetails({order}) {
  const ended = ['returned','cancelled','delivered','returning','partial'].includes(order.status)
  // Legacy orders have a single quantity. Preserve the stored totals when prices change.
  const products = [[product, order.blush ?? order.quantity], [gloss, order.gloss ?? 0]]
  const shipping = Number(order.shipping ?? 0)
  return <section className="mx-auto max-w-xl space-y-5 rounded-2xl border border-rose-100 bg-white p-5 sm:p-7">
    <header className="flex flex-wrap items-center justify-between gap-2">
      <div><h2 className="font-medium text-noir">{order.order_no}</h2><p className="text-xs text-muted">{formatDateTime(order.created_at)}</p></div>
      <StatusBadge status={order.status}/>
    </header>
    <ul className="space-y-3 border-y border-rose-100 py-4">
      {products.map(([item, quantity])=>quantity>0 && (
        <li key={item.id} className="flex items-center gap-4">
          <ProductPhoto product={item} className="size-16" />
          <div>
            <div className="font-display text-xl text-noir">{item.name}</div>
            <div className="text-sm text-muted">{item.specs[0].value} × {quantity}</div>
          </div>
        </li>
      ))}
    </ul>
    <p className="flex justify-between gap-2 text-sm"><span>{order.blush && order.gloss ? 'Subtotal with Duo discount' : 'Subtotal'}</span><span>{formatMoney(order.total - shipping)}</span></p>
    <p className="flex justify-between gap-2 text-sm"><span className="flex items-center gap-2"><Truck size={17} aria-hidden="true"/> Shipping · Cash on delivery</span><span>{shipping ? formatMoney(shipping) : 'Free'}</span></p>
    {!ended && order.current_cod != null && <p className="text-sm text-rose-700">The payment amount changed after checkout. Please confirm it before paying the courier.</p>}
    {order.tracking_no && <p className="flex items-center gap-2 text-sm"><Package size={17} aria-hidden="true"/>Tracking number {order.tracking_no}</p>}
    <p className="flex justify-between gap-3 text-lg font-semibold text-rose-700">
      <span>{ended || order.preview ? 'Order total' : 'Pay on delivery'}</span>
      <span>{formatMoney(!ended && order.current_cod != null ? order.current_cod : order.total)}</span>
    </p>
  </section>
}
