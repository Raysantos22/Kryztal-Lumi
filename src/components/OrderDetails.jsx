import { Package, Truck } from 'lucide-react'
import { StatusBadge } from './ui.jsx'
import { formatDateTime, formatMoney } from '../lib/format.js'
import { product } from '../content/store.js'

export default function OrderDetails({order}) {
  const ended = ['returned','cancelled','delivered','returning','partial'].includes(order.status)
  return <section className="mx-auto max-w-xl space-y-5 rounded-2xl border border-rose-100 bg-white p-5 sm:p-7">
    <header className="flex flex-wrap items-center justify-between gap-2">
      <div><h2 className="font-medium text-noir">{order.order_no}</h2><p className="text-xs text-muted">{formatDateTime(order.created_at)}</p></div>
      <StatusBadge status={order.status}/>
    </header>
    <div className="flex items-center gap-4 border-y border-rose-100 py-4">
      <img className="h-16 w-16 rounded-xl object-cover" src={product.images[0].url} alt=""/>
      <div className="flex-1"><div className="font-display text-xl text-noir">{product.name}</div><div className="text-sm text-muted">Lip balm × {order.quantity}</div></div>
      <strong>{formatMoney(order.total)}</strong>
    </div>
    <p className="flex items-center gap-2 text-sm"><Truck size={17} aria-hidden="true"/> Free shipping · Cash on delivery</p>
    {!ended && order.current_cod != null && <p className="text-sm text-rose-700">The payment amount changed after checkout. Please confirm it before paying the courier.</p>}
    {order.tracking_no && <p className="flex items-center gap-2 text-sm"><Package size={17} aria-hidden="true"/>Tracking number {order.tracking_no}</p>}
    <p className="flex justify-between gap-3 text-lg font-semibold text-rose-700">
      <span>{ended || order.preview ? 'Order total' : 'Pay on delivery'}</span>
      <span>{formatMoney(!ended && order.current_cod != null ? order.current_cod : order.total)}</span>
    </p>
  </section>
}
