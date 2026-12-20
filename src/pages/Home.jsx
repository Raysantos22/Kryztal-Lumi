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
import { DuoOffer } from '../components/OrderOptions.jsx'
import { PriceBlock } from '../components/OrderForm.jsx'
import { PAIR, GLOSS_PAIR, SHIPPING } from '../lib/pricing.js'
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
        <Truck className="h-4 w-4 text-rose-600" aria-hidden="true" /> Free shipping on Magic Blush
      </li>
    </ul>
  )
}

// --------------------------------------------------------------- Hero ---
function Hero({ product, gloss, settings, price, soldOut }) {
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
          <DeliveryNotes settings={settings} className="mt-5" />
          {gloss && (
            <a href="#gloss" className="mt-6 inline-flex items-center gap-3 border-t border-rose-200 pt-4 font-medium text-rose-700 underline-offset-4 hover:underline">
              <img src={gloss.images[0].url} alt="" className="h-12 w-9 rounded-lg object-contain" />
              <span>Meet {gloss.name}<span className="block text-sm font-normal text-ink">{formatMoney(gloss.price)} + {formatMoney(SHIPPING)} shipping for one</span></span>
              <ArrowRight size={16} aria-hidden="true" />
            </a>
          )}
        </div>
      </div>
    </section>
  )
}

function Gloss({product}) {
  const path = '/product/' + product.slug
  return (
    <section id="gloss" className="scroll-mt-20 border-b border-rose-100 bg-white/50 py-12 sm:py-16" aria-labelledby="gloss-title">
      <div className="container-page max-w-5xl">
        <div className="grid items-center gap-6 sm:grid-cols-[0.8fr_1fr] sm:gap-12">
          <Link to={path} className="photo-frame mx-auto block w-full max-w-[19rem]">
            <img src={product.images[0].url} alt={product.images[0].alt} loading="lazy" className="aspect-[3/4] w-full object-contain" />
          </Link>
          <div>
            <Eyebrow>Clear shine</Eyebrow>
            <h2 id="gloss-title" className="mt-3 text-4xl leading-tight text-noir sm:text-5xl">
              <Link to={path}>{product.name}</Link>
            </h2>
            <p className="mt-4 max-w-md text-lg text-ink">Keep your gloss close. The loop on the pink cap slips onto your keychain.</p>
            <div className="mt-5 flex flex-wrap items-baseline gap-2">
              <PriceBlock price={product.price} />
              <span className="text-sm text-muted">+ {formatMoney(SHIPPING)} shipping for one</span>
            </div>
            {product.stock >= 2 && <p className="mt-2 text-rose-800">Get two for <strong>{formatMoney(GLOSS_PAIR)}</strong> with free shipping.</p>}
            <div className="mt-6 flex flex-wrap gap-3">
              {product.stock > 0 ? <Link to={path+'#order-form'} className="btn-solid">Order now</Link> : <span className="btn-outline">Sold out</span>}
              <Link to={path} className="btn-outline">View gloss</Link>
            </div>
          </div>
        </div>
        <div className="mt-10"><DuoOffer /></div>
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
    title: !isLaunch ? 'Shop' : 'Magic Blush & Magic Lip Gloss',
    description: isLaunch
      ? 'Shop Magic Blush lip balm, Magic Lip Gloss and the Duo. Cash on delivery throughout the Philippines.'
      : 'Kryztal Lumi beauty — order online with nationwide shipping in the Philippines.',
  })

  if (!isLaunch) return <Shop />

  const soldOut = availableStock(featured) <= 0
  const gloss = products.find(p => p.kind === 'gloss')

  return (
    <div className="bg-ivory">
      <Hero product={featured} gloss={gloss} settings={settings} price={price} soldOut={soldOut} />
      {gloss && <Gloss product={gloss} />}
      <Meet product={featured} />
      <Details />
      <HowTo />
      <Faq faq={settings?.faq || []} />

      <Closing product={featured} settings={settings} price={price} />
    </div>
  )
}
