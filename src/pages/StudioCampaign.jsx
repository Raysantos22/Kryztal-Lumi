import { useEffect, useId, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import { HERO } from '../content/crystalBlush.js'
import { availableStock } from '../lib/catalog.js'
import { formatMoney } from '../lib/format.js'
import './studio-campaign.css'

const wideScreen = '(min-width: 48rem), (orientation: landscape) and (min-width: 34rem)'

function BlushSlide({ product, first }) {
  const soldOut = availableStock(product) <= 0
  return (
    <>
      <div className="studio-portrait">
        <img src="/images/home/magic-blush-natural-grip.webp" width="941" height="1671" fetchPriority={first ? 'high' : 'low'}
          draggable="false" alt="A smiling model in pink satin holding the Magic Blush compact beside her cheek" />
      </div>
      <div className="studio-copy">
        <h1 id="studio-title">{HERO.title[0]} <span>{HERO.title[1]}</span>
          <svg aria-hidden="true" viewBox="0 0 30 34" fill="currentColor">
            <path d="M11 0C12.5 9 15 12 22 14C15 16 12.5 19 11 28C9.5 19 7 16 0 14C7 12 9.5 9 11 0ZM24 19C25 24 26 25.5 30 26.5C26 27.5 25 29 24 34C23 29 22 27.5 18 26.5C22 25.5 23 24 24 19Z" />
          </svg>
        </h1>
        <p className="studio-caption">{HERO.text}</p>
        <Link to={'/product/' + product.slug} className="studio-shop">
          {soldOut ? 'Magic Blush · Sold out' : HERO.primary}
          <ArrowRight aria-hidden="true" size={18} strokeWidth={1.5} />
        </Link>
      </div>
    </>
  )
}

function HolidaySlide({ href }) {
  return (
    <Link to={href} className="studio-holiday"
      aria-label="Shop Christmas Glow, Magic Blush and Magic Lip Gloss for ₱619 with free shipping. Regular value ₱1,188.">
      <picture>
        <source media={wideScreen}
          srcSet="/images/home/christmas-charm-wide.webp" width="1882" height="836" />
        <img src="/images/home/christmas-charm-portrait.webp" width="1024" height="1536"
          draggable="false" alt="Magic Blush compacts and flower charm lip glosses arranged as a Christmas tree"
          fetchPriority="high" decoding="async" />
      </picture>
      <span>Shop now <ArrowRight aria-hidden="true" size={16} strokeWidth={1.5} /></span>
    </Link>
  )
}

function GlossArtwork() {
  const labelId = useId()
  return (
    <div className="studio-gloss-art">
      <img src="/images/home/gloss-roller-clean.webp" width="1672" height="941" draggable="false"
        alt="Magic Lip Gloss with a pink flower charm beside an open tube with a clear rollerball in a pink collar"
        fetchPriority="low" decoding="async" />
      {/* One print, in photo coordinates, for both bottles and their reflections. */}
      <svg viewBox="0 0 1672 941" aria-hidden="true" fill="white">
        <defs>
          <g id={labelId} opacity=".96" filter="drop-shadow(0.4px 0.8px 0.8px #80153b55)">
            <image href="/images/logo-sm.webp" x="-48" y="-24.6" width="96" height="49.2"
              filter="brightness(0) invert(1)" />
            <text textAnchor="middle" fontSize="9.5" fontWeight="500">
              <tspan x="0" y="34.5">magic</tspan>
              <tspan x="0" y="44.5">lip gloss</tspan>
            </text>
            <path d="M-20 30Q-20 33-17 33Q-20 33-20 36Q-20 33-23 33Q-20 33-20 30ZM-24 28l1 2-1 2-1-2z
                     M20 30Q20 33 23 33Q20 33 20 36Q20 33 17 33Q20 33 20 30ZM24 28l1 2-1 2-1-2z" />
          </g>
        </defs>
        <use href={'#' + labelId} transform="translate(1099 513) rotate(-90)" />
        <use href={'#' + labelId} transform="translate(1352 604) rotate(-90) scale(.95)" />
        <g opacity=".64">
          <use href={'#' + labelId} transform="translate(1099 840) scale(1 -.65) rotate(-90)" />
          <use href={'#' + labelId} transform="translate(1352 824) scale(.95 -.68) rotate(-90)" />
        </g>
      </svg>
    </div>
  )
}

function ProductSlide({ product }) {
  const gloss = product.kind === 'gloss'
  const price = formatMoney(product.price)
  const original = product.compare_at_price > product.price ? formatMoney(product.compare_at_price) : ''
  return (
    <Link to={'/product/' + product.slug} className={'studio-product ' + (gloss ? 'studio-gloss' : 'studio-stack')}
      aria-label={`Shop ${product.name} for ${price}${original ? `, originally ${original}` : ''}`}>
      {gloss ? (
        <GlossArtwork />
      ) : (
        <img className="studio-stack-art" src="/images/home/magic-blush-pink-stack.webp"
          width="1086" height="1448" draggable="false"
          alt="Five clear Magic Blush compacts stacked with the top one open to show the pale blush"
          fetchPriority="low" decoding="async" />
      )}
      <div className="studio-product-copy">
        {!gloss && <p className="studio-balm-label">{HERO.eyebrow}</p>}
        <h2>
          {gloss ? <>Magic <em>Lip Gloss</em></> : (
            <>
              <span>Magic</span>{' '}
              <em>Blush
                <svg aria-hidden="true" viewBox="0 0 280 32" fill="currentColor">
                  <path d="M3 27C53 4 179-7 248 10C164 3 66 14 3 27Z" />
                  <path d="M258 0Q259 12 271 14Q259 15 258 29Q256 15 245 14Q256 12 258 0Z" />
                </svg>
              </em>
            </>
          )}
        </h2>
        <p className="studio-caption">
          {gloss ? 'Roll on a glossy pink finish.' : 'Tap and blend for rosy cheeks.'}
        </p>
        <span className="studio-shop">
          <span>
            Shop {gloss ? 'lip gloss' : 'blush'} · {price}
            {original && <> <s>{original}</s></>}
          </span>
          <ArrowRight aria-hidden="true" size={18} strokeWidth={1.5} />
        </span>
      </div>
    </Link>
  )
}

export default function StudioCampaign({ product, gloss, holidayPath }) {
  const [index, setIndex] = useState(0)
  const campaign = useRef(null)
  const start = useRef(null)
  const slides = []
  if (holidayPath) slides.push(<HolidaySlide key="holiday" href={holidayPath} />)
  slides.push(<BlushSlide key="blush" product={product} first={!holidayPath} />)
  if (availableStock(gloss) > 0) slides.push(<ProductSlide key="gloss" product={gloss} />)
  if (availableStock(product) > 0) slides.push(<ProductSlide key="stack" product={product} />)
  const count = slides.length
  const active = index % count

  useEffect(() => {
    if (count < 2) return
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
    const timer = setInterval(() => {
      if (document.hidden || reducedMotion.matches || campaign.current?.matches(':focus-within')) return
      setIndex((active + 1) % count)
    }, 8000)
    return () => clearInterval(timer)
  }, [active, count])

  function swipe(event) {
    if (!start.current || count < 2) return
    const end = event.changedTouches[0]
    const dx = end.clientX - start.current.clientX
    const dy = end.clientY - start.current.clientY
    start.current = null
    if (Math.abs(dx) > Math.max(40, Math.abs(dy) * 1.5)) {
      setIndex((active + (dx < 0 ? 1 : -1) + count) % count)
    }
  }

  function navigate(event) {
    if (count < 2 || !['ArrowRight', 'ArrowLeft'].includes(event.key)) return
    event.preventDefault()
    setIndex((active + (event.key === 'ArrowRight' ? 1 : -1) + count) % count)
    requestAnimationFrame(() => {
      campaign.current?.querySelector('.studio-slide:not([inert]) a')?.focus({ preventScroll: true })
    })
  }

  return (
    <section ref={campaign} className="studio-campaign" aria-label="Featured products"
      aria-roledescription={count > 1 ? 'carousel' : undefined}
      onTouchStart={event => { start.current = event.touches.length === 1 ? event.touches[0] : null }}
      onTouchEnd={swipe}
      onTouchCancel={() => { start.current = null }}
      onKeyDown={navigate}>
      {slides.map((slide, i) => (
        <div key={slide.key} className={slide.type === BlushSlide ? 'studio-slide studio-blush' : 'studio-slide'} inert={active !== i}>
          {slide}
        </div>
      ))}
    </section>
  )
}
