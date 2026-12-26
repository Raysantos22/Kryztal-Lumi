import { useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Banknote, Menu, Package, Search, ShoppingCart, Truck, X } from 'lucide-react'
import { useBag } from '../lib/BagContext.jsx'
import { useStore } from '../lib/StoreContext.jsx'
import { useDialog } from '../lib/useDialog.js'
import { formatMoney } from '../lib/format.js'
import { quote, SINGLE } from '../lib/pricing.js'
import { ProductPhoto } from './OrderSummary.jsx'
import './storefront-header.css'

const duo = quote(1, 1)

function Navigation({ showDuo, onClose }) {
  const { products } = useStore()
  return (
    <nav aria-label={onClose ? 'Mobile' : 'Main'} className="lumi-links">
      <Link to="/shop" onClick={onClose}>Shop All</Link>
      {products.map(product => (
        <Link key={product.id} to={`/product/${product.slug}`} onClick={onClose}>
          {product.kind === 'gloss' && !onClose ? 'Lip Gloss' : product.name}
        </Link>
      ))}
      {showDuo && <a href="#duo" onClick={onClose}>The Duo</a>}
      {onClose && <>
        <Link to="/about" onClick={onClose}>About Us</Link>
        <Link to="/shipping-returns" onClick={onClose}>Shipping &amp; payment</Link>
        <Link to="/faq" onClick={onClose}>FAQ</Link>
      </>}
    </nav>
  )
}

function ProductSearch({ showDuo, inputRef, onClose }) {
  const { products, loading, error } = useStore()
  const [query, setQuery] = useState('')
  const firstResult = useRef(null)
  const words = query.trim().toLowerCase().split(/\s+/)
  const matches = text => words.every(word => text.toLowerCase().includes(word))
  const results = products.filter(p => matches(`${p.name} ${p.subtitle}`))
  const matchDuo = showDuo && matches('Magic Blush + Magic Lip Gloss Duo Cheek Blush Set 2 Bundle')
  const count = results.length + Number(matchDuo)
  return (
    <form role="search" onSubmit={event => {
      event.preventDefault()
      if (query.trim()) firstResult.current?.click()
    }}>
      <label className="flex items-center gap-3 border-b border-current py-3">
        <Search aria-hidden="true" size={22} strokeWidth={1.5} />
        <input ref={inputRef} type="search" aria-label="Search products" placeholder="Search blush, gloss, duo…"
          className="min-w-0 flex-1 text-base text-noir" value={query} onChange={e => setQuery(e.target.value)} />
      </label>
      <p role="status" className="mt-6 mb-2 text-sm text-muted">
        {loading ? 'Loading products…' : error ? 'Products are unavailable. Please try again.' :
          !count ? 'No matches. Try “blush” or “gloss”.' :
            query.trim() ? `${count} result${count === 1 ? '' : 's'}` : 'Shop all products'}
      </p>
      <div className="divide-y divide-rose-100 text-noir">
        {results.map((product, index) => (
          <Link key={product.id} ref={index === 0 ? firstResult : null} to={`/product/${product.slug}`}
            className="flex items-center gap-4 py-4 hover:text-rose-600" onClick={onClose}>
            <ProductPhoto product={product} className="size-14" />
            <span>{product.name}<span className="block text-sm text-muted">{product.stock ? formatMoney(product.price) : 'Sold out'}</span></span>
          </Link>
        ))}
        {matchDuo && (
          <a href="#duo" ref={results.length ? null : firstResult} className="flex items-center gap-4 py-4 hover:text-rose-600" onClick={onClose}>
            <span className="flex -space-x-2">
              {products.map(product => <ProductPhoto key={product.id} product={product} className="size-8" />)}
            </span>
            <span>Blush + Gloss Duo<span className="block text-sm text-muted">{formatMoney(duo.total)}</span></span>
          </a>
        )}
      </div>
    </form>
  )
}

function HeaderDrawer({ panel, showDuo, onClose }) {
  const inputRef = useRef(null)
  const dialog = useDialog(true, onClose, inputRef)
  return (
    <div className="lumi-header-drawer fixed inset-0 z-[60]">
      <div className="animate-fade absolute inset-0 bg-noir/35" onClick={onClose} aria-hidden="true" />
      <aside ref={dialog} id={`lumi-${panel}`} role="dialog" aria-modal="true" aria-labelledby="lumi-drawer-title"
        className="animate-drawer absolute inset-y-0 right-0 w-[min(26rem,94vw)] overflow-y-auto bg-white p-6 shadow-xl">
        <div className="mb-4 flex items-center justify-between">
          <h2 id="lumi-drawer-title" className="font-sans text-2xl">{panel === 'search' ? 'Search' : 'Menu'}</h2>
          <button type="button" aria-label={`Close ${panel}`} className="lumi-icon" onClick={onClose}>
            <X aria-hidden="true" size={28} strokeWidth={1.3} />
          </button>
        </div>
        {panel === 'search'
          ? <ProductSearch showDuo={showDuo} inputRef={inputRef} onClose={onClose} />
          : <Navigation showDuo={showDuo} onClose={onClose} />}
      </aside>
    </div>
  )
}

export default function StorefrontHeader() {
  const { products, settings } = useStore()
  const { count, setOpen } = useBag()
  const [panel, setPanel] = useState(null)
  const showDuo = products.length === 2 && products.every(p => p.stock > 0)
  const shippingThreshold = settings?.free_shipping_threshold ?? SINGLE
  return (
    <>
      <header className="lumi-header">
        <Link to="/shipping-returns" className="lumi-shipping" data-testid="announcement">
          <span>
            <Truck aria-hidden="true" size={22} strokeWidth={1.2} />
            <span>Free shipping <span className="lumi-on-orders">on orders </span>{formatMoney(shippingThreshold)}+</span>
          </span>
          {settings?.cod_enabled && (
            <span>
              <Banknote aria-hidden="true" size={22} strokeWidth={1.2} />
              Cash on delivery (COD)
            </span>
          )}
        </Link>
        <div className="lumi-nav">
          <Link to="/" className="lumi-brand" aria-label="Kryztal Lumi — home">
            <img src="/images/logo-sm.webp" alt="Kryztal Lumi" width="480" height="246" />
          </Link>
          <Navigation showDuo={showDuo} />
          <div className="lumi-actions">
            <button type="button" className="lumi-icon" aria-label="Search products" onClick={() => setPanel('search')}
              aria-haspopup="dialog" aria-expanded={panel === 'search'} aria-controls="lumi-search">
              <Search aria-hidden="true" size={23} strokeWidth={1.1} />
            </button>
            <Link to="/shipping-returns" className="lumi-icon lumi-parcel" aria-label="Shipping and couriers" title="Shipping and couriers">
              <Package aria-hidden="true" size={23} strokeWidth={1.1} />
            </Link>
            <button type="button" className="lumi-icon relative" onClick={() => setOpen(true)} data-testid="bag-button"
              aria-haspopup="dialog" aria-label={`Open bag, ${count} item${count === 1 ? '' : 's'}`}>
              <ShoppingCart aria-hidden="true" size={23} strokeWidth={1.1} />
              {count > 0 && <span className="lumi-count">{count}</span>}
            </button>
            <button type="button" className="lumi-icon lumi-menu" aria-label="Open menu" onClick={() => setPanel('menu')}
              aria-haspopup="dialog" aria-expanded={panel === 'menu'} aria-controls="lumi-menu">
              <Menu aria-hidden="true" size={28} strokeWidth={1.1} />
            </button>
          </div>
        </div>
      </header>
      {panel && <HeaderDrawer panel={panel} showDuo={showDuo} onClose={() => setPanel(null)} />}
    </>
  )
}
