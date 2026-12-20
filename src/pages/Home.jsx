import { useEffect } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { ArrowRight, Banknote, Truck } from 'lucide-react'
import { useStore } from '../lib/StoreContext.jsx'
import { useSeo } from '../lib/useSeo.js'
import { availableStock, priceRange } from '../lib/catalog.js'
import { formatMoney } from '../lib/format.js'
import { img } from '../content/assets.js'
import { CLOSING, FEATURES, HERO, HOW_TO, LAUNCH_SLUG, MEET, SHADE } from '../content/crystalBlush.js'
import { Eyebrow } from '../components/ui.jsx'
import { FeatureList } from '../components/Features.jsx'
import ProductCard from '../components/ProductCard.jsx'
import { PriceBlock } from '../components/OrderForm.jsx'
import { PAIR } from '../lib/pricing.js'
import Shop from './Shop.jsx'

function DeliveryNotes({ settings, className = '' }) {
  return (
    <ul className={`flex flex-wrap gap-x-5 gap-y-2 text-sm text-ink ${className}`}>
      {settings?.cod_enabled && (
        <li className="flex items-center gap-2">
          <Banknote className="h-4 w-4 text-rose-600" aria-hidden="true" /> Cash on delivery
        </li>
      )}
      <li className="flex items-center gap-2">
        <Truck className="h-4 w-4 text-rose-600" aria-hidden="true" /> Free shipping nationwide
      </li>
    </ul>
  )
}

// --------------------------------------------------------------- Hero ---
function Hero({ product, settings, price, soldOut }) {
  return (
    <section className="bg-blush-100" aria-labelledby="hero-title">
      <div className="container-page grid gap-6 pt-4 pb-10 md:grid-cols-[1fr_1fr] md:items-center md:gap-10 md:py-12 lg:gap-16 lg:py-16">
        <div className="relative md:order-2">
          <img
            {...img('compactTop', '(min-width: 1152px) 520px, (min-width: 768px) 50vw, 100vw')}
            fetchPriority="high"
            loading="eager"
            className="aspect-square h-auto w-full rounded-3xl object-cover object-[50%_46.5%] ring-1 ring-rose-100"
          />
        </div>
        <div className="md:order-1">
          <Eyebrow>{HERO.eyebrow}</Eyebrow>
          <h1 id="hero-title" className="mt-3 text-[2.6rem] leading-[1.02] text-noir sm:text-6xl lg:text-7xl">
            {HERO.title.map((line) => (
              <span key={line} className="block">
                {line}
              </span>
            ))}
          </h1>
          <p className="mt-4 max-w-md text-lg text-ink sm:text-xl">{HERO.text}</p>
          <div className="mt-5 flex flex-wrap items-center gap-3" data-testid="hero-price">
            <PriceBlock price={price} compareAt={product.compare_at_price} />
            {soldOut && (
              <span className="rounded-full bg-noir px-3 py-1 text-xs font-medium text-ivory" data-testid="hero-sold-out">
                Sold out
              </span>
            )}
          </div>
          {availableStock(product) >= 2 && <p className="mt-2 text-base text-rose-800">Get two for <strong>{formatMoney(PAIR)}</strong> with free shipping.</p>}
          <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
            <Link to={`/product/${product.slug}`} className="btn-solid">
              {HERO.primary}
            </Link>
            <a href="#shade" className="btn-outline scroll-mt-20">
              {HERO.secondary}
            </a>
          </div>
          <DeliveryNotes settings={settings} className="mt-6" />
        </div>
      </div>
    </section>
  )
}

// --------------------------------------------------- Meet Magic Blush ---
function Meet({ product }) {
  return (
    <section id="shade" className="scroll-mt-20 py-16 sm:py-24" aria-labelledby="meet-title">
      <div className="container-page grid gap-10 md:grid-cols-2 md:items-center lg:gap-16">
        <div className="photo-frame">
          <img {...img('panCloseup', '(min-width: 768px) 50vw, 100vw')} loading="lazy" className="aspect-square h-auto w-full object-cover" />
        </div>
        <div>
          <Eyebrow>{product.subtitle || HERO.eyebrow}</Eyebrow>
          <h2 id="meet-title" className="mt-3 text-4xl text-noir sm:text-5xl">
            {MEET.title}
          </h2>
          <div className="mt-5 space-y-4 text-lg leading-relaxed text-ink">
            {MEET.paragraphs.map((p) => (
              <p key={p}>{p}</p>
            ))}
          </div>
          <p className="mt-3 text-sm text-muted" data-testid="shade-note">{SHADE.note}</p>
          <Link to={`/product/${product.slug}`} className="mt-7 inline-flex min-h-11 items-center gap-2 font-medium text-rose-700 underline-offset-4 hover:underline">
            View product details <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </section>
  )
}

// Only show features and photos supplied for this formula.
function Details() {
  return (
    <section className="border-t border-rose-100 bg-blush-50 py-14 sm:py-20" aria-labelledby="details-title">
      <div className="container-page">
        <Eyebrow>Product details</Eyebrow>
        <h2 id="details-title" className="mt-3 text-4xl text-noir sm:text-5xl">
          What you get
        </h2>
        <FeatureList items={FEATURES} className="mt-8 sm:grid-cols-3" />
      </div>
    </section>
  )
}

// -------------------------------------------------------------- How to use ---
function HowTo() {
  return (
    <section className="border-y border-rose-100 bg-pearl py-16 sm:py-20" aria-labelledby="howto-title">
      <div className="container-page">
        <Eyebrow>How to use</Eyebrow>
        <h2 id="howto-title" className="mt-3 text-4xl text-noir sm:text-5xl">
          A touch of rosy pink
        </h2>
        <ol className="mt-10 grid gap-6 sm:grid-cols-3">
          {HOW_TO.map((step, i) => (
            <li key={step.title} className="rounded-2xl bg-white p-6 ring-1 ring-rose-100">
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-rose-500 font-semibold text-white" aria-hidden="true">
                {i + 1}
              </span>
              <h3 className="mt-4 font-sans text-lg font-semibold text-noir">{step.title}</h3>
              <p className="mt-1 text-muted">{step.text}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  )
}

// --------------------------------------------------------------------- FAQ ---
function Faq({ faq }) {
  if (!faq.length) return null
  return (
    <section className="py-16 sm:py-24" aria-labelledby="faq-title">
      <div className="container-page grid gap-10 lg:grid-cols-[1fr_1.6fr]">
        <div>
          <Eyebrow>Good to know</Eyebrow>
          <h2 id="faq-title" className="mt-3 text-4xl text-noir sm:text-5xl">
            Questions
          </h2>
          <p className="mt-4 text-muted">Find out how to order and pay on delivery.</p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link to="/faq" className="btn-outline">
              All FAQs
            </Link>
            <Link to="/shipping-returns" className="btn-outline">
              Shipping &amp; payment
            </Link>
          </div>
        </div>
        <div className="divide-y divide-rose-200 border-y border-rose-200">
          {faq.map((f, i) => (
            <details key={i} className="group" name="home-faq">
              <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 py-4 text-lg font-medium text-noir">
                {f.q}
                <span className="text-2xl leading-none text-rose-500 transition group-open:rotate-45" aria-hidden="true">
                  +
                </span>
              </summary>
              <p className="pb-5 leading-relaxed whitespace-pre-line text-muted">{f.a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  )
}

// ----------------------------------------------------------------- Closing ---
function Closing({ product, settings, price }) {
  return (
    <section className="bg-rose-500 text-white" aria-labelledby="closing-title">
      <div className="container-page flex flex-col items-center py-16 text-center sm:py-20">
        <img src="/images/monogram.webp" alt="" width="400" height="400" loading="lazy" className="h-14 w-14 rounded-full bg-ivory p-2" />
        <h2 id="closing-title" className="mt-5 text-4xl sm:text-5xl">
          {CLOSING.title}
        </h2>
        <p className="mt-3 max-w-md text-white">
          {product.name} · {formatMoney(price)}
          {settings?.cod_enabled ? `. ${CLOSING.text}` : ''}
        </p>
        <Link to={`/product/${product.slug}`} className="btn-light mt-8 px-10">
          {HERO.primary}
        </Link>
      </div>
    </section>
  )
}

export default function Home() {
  const { featured, settings, products } = useStore()
  const { hash } = useLocation()
  const isLaunch = featured?.slug === LAUNCH_SLUG

  // Links like /#shade from other pages: scroll once the section exists.
  useEffect(() => {
    if (!hash || !isLaunch) return
    const t = setTimeout(() => document.getElementById(hash.slice(1))?.scrollIntoView({ block: 'start' }), 50)
    return () => clearTimeout(t)
  }, [hash, isLaunch])
  const price = featured ? priceRange(featured).min : 0

  useSeo({
    title: !isLaunch ? 'Shop' : `${featured.name} — ${featured.subtitle || HERO.eyebrow}`,
    description: isLaunch
      ? `${HERO.title.join(' ')} ${HERO.text} ${formatMoney(price)}${settings?.cod_enabled ? ' · cash on delivery' : ''} · nationwide shipping in the Philippines.`
      : 'Kryztal Lumi beauty — order online with nationwide shipping in the Philippines.',
  })

  if (!isLaunch) return <Shop />

  const soldOut = availableStock(featured) <= 0
  const others = products.filter((p) => p.id !== featured.id)

  return (
    <div className="bg-ivory">
      <Hero product={featured} settings={settings} price={price} soldOut={soldOut} />
      <Meet product={featured} />
      <Details />
      <HowTo />
      <Faq faq={settings?.faq || []} />

      {others.length > 0 && (
        <section className="container-page pb-16 sm:pb-24" aria-labelledby="others-title">
          <h2 id="others-title" className="text-3xl text-noir">
            Also in the shop
          </h2>
          <div className="mt-8 grid grid-cols-2 gap-x-4 gap-y-10 sm:gap-x-6 lg:grid-cols-3">
            {others.slice(0, 6).map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </section>
      )}

      <Closing product={featured} settings={settings} price={price} />
    </div>
  )
}
