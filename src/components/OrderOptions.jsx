import { Check, Truck } from 'lucide-react'
import { Link } from 'react-router-dom'
import { formatMoney } from '../lib/format.js'
import { quote } from '../lib/pricing.js'
import { canShipGlossPairFree, DUO_REGULAR_VALUE, singleProductQuote } from '../lib/catalog.js'
import { useStore } from '../lib/StoreContext.jsx'
import { ProductPhoto } from './OrderSummary.jsx'
import { QuantityInput } from './ui.jsx'

const duo = quote(1,1)
const savingsPercent = Math.round(100 * (DUO_REGULAR_VALUE - duo.subtotal) / DUO_REGULAR_VALUE)
const option = 'rounded-2xl border border-rose-200 bg-white/70 p-3 text-left transition hover:border-rose-500 aria-pressed:border-rose-600 aria-pressed:bg-blush-100 aria-pressed:ring-1 aria-pressed:ring-rose-600 disabled:opacity-50'

export function DuoSavings() {
  if (savingsPercent <= 0) return null
  return (
    <span className="whitespace-nowrap rounded-full bg-rose-700 px-2.5 py-1 text-xs font-semibold text-white">
      Save up to {savingsPercent}%
    </span>
  )
}

export function ProductShipping({ product, prices }) {
  if (product.kind !== 'gloss' || prices.discount) return null
  if (prices.shipping > 0) {
    if (!canShipGlossPairFree(product)) return null
    return (
      <p className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-rose-100 px-3 py-1 text-sm font-semibold text-rose-700">
        <Truck size={16} aria-hidden="true" /> Buy 2 · Free shipping
      </p>
    )
  }
  return (
    <p className="mt-2 text-sm text-ink">
      Free shipping · <strong>{formatMoney(prices.total)} on delivery</strong>
    </p>
  )
}

function DuoBenefits() {
  return (
    <span className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
      <span className="text-muted">Regular value {formatMoney(DUO_REGULAR_VALUE)}</span>
      {duo.shipping === 0 && (
        <span className="inline-flex items-center gap-1 font-medium text-rose-700">
          <Truck size={14} aria-hidden="true" /> Free shipping
        </span>
      )}
    </span>
  )
}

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
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-xl leading-tight text-noir min-[360px]:text-2xl">Blush + Gloss Duo · {formatMoney(duo.total)}</h2>
          <DuoSavings />
        </div>
        <p className="mt-1 text-sm text-ink">1 Magic Blush + 1 Magic Lip Gloss</p>
        <DuoBenefits />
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
  const choices = Array.from({length: product.max_per_order}, (_, i) => singleProductQuote(product, i + 1))
  const quantity = prices[product.kind]
  return <div className={'@container grid gap-2 ' + (choices.length === 2 ? 'grid-cols-2' : 'grid-cols-3')} role="group" aria-label="Choose quantity">
    {compact && !hasDuo ? (
      <div className="col-span-full flex flex-wrap items-center gap-1.5 @min-[21rem]:gap-2">
        <span className="hidden text-sm font-medium text-noir @min-[26rem]:inline">Quantity</span>
        <QuantityInput value={quantity} onChange={n=>onChange(singleProductQuote(product,n))} max={max} />
        {choices.slice(1, max).map(choice => (
          <button key={choice.qty} type="button" aria-pressed={quantity === choice.qty} onClick={()=>onChange(choice)}
            className="min-h-11 grow rounded-full border border-rose-200 px-1 text-xs font-medium text-rose-700 @min-[21rem]:px-2 @min-[21rem]:text-sm hover:bg-blush-100 aria-pressed:border-rose-500 aria-pressed:bg-blush-100">
            {choice.qty} for {formatMoney(choice.subtotal)}
          </button>
        ))}
      </div>
    ) : choices.map(choice => {
      const n = choice.qty
      const selected = !hasDuo && quantity === n
      return <button key={n} type="button" className={option + ' @max-[23rem]:px-1 @max-[23rem]:text-center'} aria-pressed={selected} disabled={max<n} onClick={()=>onChange(choice)}>
        <span className="flex items-center gap-1 text-sm font-medium @max-[23rem]:justify-center">
          {n} {n === 1 ? 'piece' : 'pieces'}
          {selected && <Check className="text-rose-700" size={14} aria-hidden="true" />}
        </span>
        <span className="sr-only">{product.name}</span>
        <strong className="mt-1 block text-xl text-rose-700">{formatMoney(choice.subtotal)}</strong>
        <span className="block text-xs text-muted">{max<n?'Unavailable':choice.shipping ? '+'+formatMoney(choice.shipping)+' shipping' : 'Free shipping'}</span>
      </button>
    })}
    <button type="button" className={'col-span-full flex items-center gap-3 ' + option} aria-pressed={hasDuo} disabled={!duoAvailable} onClick={()=>onChange(duo)}>
      {product.kind !== 'blush' && (
        <span className="hidden min-[420px]:inline-flex md:max-lg:hidden"><DuoPhotos /></span>
      )}
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-center gap-2">
          <span className="flex items-center gap-1 font-semibold text-noir">
            {hasDuo && <Check size={16} className="text-rose-700" aria-hidden="true" />}Duo
          </span>
          {duoAvailable && <DuoSavings />}
          <strong className="ml-auto text-xl text-rose-700">{formatMoney(duo.total)}</strong>
        </span>
        <span className="mt-1 block text-sm">1 Magic Blush + 1 Magic Lip Gloss</span>
        {duoAvailable ? <DuoBenefits /> : <span className="mt-1 block text-xs text-rose-700">Duo unavailable</span>}
      </span>
    </button>
  </div>
}
