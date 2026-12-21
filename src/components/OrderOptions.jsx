import { Check } from 'lucide-react'
import { Link } from 'react-router-dom'
import { formatMoney } from '../lib/format.js'
import { quote } from '../lib/pricing.js'
import { singleProductQuote } from '../lib/catalog.js'
import { useStore } from '../lib/StoreContext.jsx'
import { ProductPhoto } from './OrderSummary.jsx'
import { QuantityInput } from './ui.jsx'

const duo = quote(1,1)
const option = 'rounded-2xl border border-rose-200 bg-white/70 p-3 text-left transition hover:border-rose-500 aria-pressed:border-rose-600 aria-pressed:bg-blush-100 aria-pressed:ring-1 aria-pressed:ring-rose-600 disabled:opacity-50'

function DuoPhotos() {
  const { products } = useStore()
  return <span className="flex shrink-0 -space-x-2" aria-hidden="true">
    {products.map(p => <ProductPhoto key={p.id} product={p} className="size-10 ring-1 ring-rose-100" />)}
  </span>
}

export function DuoOffer() {
  const { products } = useStore()
  if (!products.every(p => p.stock > 0)) return null
  return (
    <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-rose-200 bg-blush-50 p-5 sm:p-6">
      <span className="hidden sm:inline-flex"><DuoPhotos /></span>
      <div className="w-full sm:w-auto sm:flex-1">
        <h2 className="text-xl leading-tight text-noir min-[360px]:text-2xl">Blush + Gloss Duo · {formatMoney(duo.total)}</h2>
        <p className="mt-1 text-sm text-ink">1 Magic Blush + 1 Magic Lip Gloss</p>
        <p className="mt-1 text-sm font-medium text-rose-700">Save {formatMoney(duo.discount)} · Free shipping</p>
      </div>
      <Link to="/product/magic-lip-gloss?duo=1#order-form" className="btn-solid w-full sm:w-auto">Order the Duo</Link>
    </div>
  )
}

export default function OrderOptions({product, prices, onChange, compact = false}) {
  const { products } = useStore()
  const hasDuo = prices.discount > 0
  const duoAvailable = products.every(p => p.stock > 0)
  const max = Math.min(product.stock, product.max_per_order)
  const pair = singleProductQuote(product, 2)
  const quantity = prices[product.kind]
  return <div className="grid grid-cols-2 gap-3" role="group" aria-label="Choose quantity">
    {compact && !hasDuo ? (
      <div className="col-span-2 flex flex-wrap items-center gap-2 min-[390px]:gap-x-4">
        <span className="text-sm font-medium text-noir max-[349px]:sr-only">Quantity</span>
        <QuantityInput value={quantity} onChange={n=>onChange(singleProductQuote(product,n))} max={max} />
        {max >= 2 && (
          <button type="button" aria-pressed={quantity === 2} onClick={()=>onChange(pair)}
            className="min-h-11 rounded-full border border-rose-200 px-2 text-sm font-medium text-rose-700 min-[390px]:px-3 hover:bg-blush-100 aria-pressed:border-rose-500 aria-pressed:bg-blush-100">
            2 for {formatMoney(pair.subtotal)}
          </button>
        )}
      </div>
    ) : [1,2].map(n => {
      const choice = singleProductQuote(product, n)
      const selected = !hasDuo && quantity === n
      return <button key={n} type="button" className={'relative ' + option} aria-pressed={selected} disabled={max<n} onClick={()=>onChange(choice)}>
        <span className="block text-sm font-medium">{n===1?'1 piece':'2 pieces'}</span>
        {selected && <Check className="absolute top-3 right-2.5 text-rose-700" size={16} aria-hidden="true" />}
        <span className="block text-xs text-muted">{product.name}</span>
        <strong className="mt-1 block text-xl text-rose-700">{formatMoney(choice.subtotal)}</strong>
        <span className="block text-xs text-muted">{max<n?'Unavailable':choice.shipping ? '+'+formatMoney(choice.shipping)+' shipping' : 'Free shipping'}</span>
      </button>
    })}
    <button type="button" className={'col-span-2 flex items-center gap-3 ' + option} aria-pressed={hasDuo} disabled={!duoAvailable} onClick={()=>onChange(duo)}>
      {product.kind !== 'blush' && (
        <span className="hidden min-[420px]:inline-flex md:max-lg:hidden"><DuoPhotos /></span>
      )}
      <span className="min-w-0 flex-1">
        <span className="flex items-center justify-between gap-2">
          <span className="flex items-center gap-1 font-semibold text-noir">
            {hasDuo && <Check size={16} className="text-rose-700" aria-hidden="true" />}Duo
          </span>
          <strong className="text-xl text-rose-700">{formatMoney(duo.total)}</strong>
        </span>
        <span className="block text-sm">1 Magic Blush + 1 Magic Lip Gloss</span>
        <span className="mt-0.5 block text-xs font-medium text-rose-700">
          {duoAvailable ? `Save ${formatMoney(duo.discount)} · Free shipping` : 'Duo unavailable'}
        </span>
      </span>
    </button>
  </div>
}
