import { Banknote, Truck } from 'lucide-react'
import { photoFit } from '../content/assets.js'
import { formatMoney } from '../lib/format.js'

export function ProductPhoto({product, className = 'size-12'}) {
  const src = product.images[0].url
  return <img src={src} alt="" className={`shrink-0 rounded-lg bg-white ${photoFit(src)} ${className}`} />
}

export default function OrderSummary({prices, bag = false}) {
  if (!prices) return null
  const pairs = Math.min(prices.blush, prices.gloss)
  return <div className="space-y-2 text-sm tabular-nums" aria-live="polite">
    {prices.discount > 0 && (
      <div className="flex justify-between gap-2 font-medium text-rose-700">
        <span>Duo discount{pairs > 1 && ` × ${pairs}`}</span>
        <span>−{formatMoney(prices.discount)}</span>
      </div>
    )}
    <div className="flex justify-between gap-2">
      <span className="flex items-center gap-2"><Truck size={16} className="text-rose-700" aria-hidden="true" />Shipping</span>
      <span>{prices.shipping ? formatMoney(prices.shipping) : 'Free'}</span>
    </div>
    <div className="flex items-center gap-2"><Banknote size={16} className="text-rose-700" aria-hidden="true" />Cash on delivery</div>
    <div className="flex justify-between gap-2 border-t border-rose-100 pt-3 text-lg font-semibold text-rose-700">
      <span>Order total</span>
      <span data-testid={bag ? 'bag-subtotal' : 'order-total'}>{formatMoney(prices.total)}</span>
    </div>
  </div>
}
