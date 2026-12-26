import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { ArrowRight, ChevronUp, ShoppingCart, Truck } from 'lucide-react'
import { DuoSavings } from '../components/OrderOptions.jsx'
import { useStore } from '../lib/StoreContext.jsx'
import { useBag } from '../lib/BagContext.jsx'
import { useSeo } from '../lib/useSeo.js'
import { availableStock, canShipGlossPairFree, DUO_REGULAR_VALUE } from '../lib/catalog.js'
import { formatMoney } from '../lib/format.js'
import { quote } from '../lib/pricing.js'
import { BLUSH_SHADE, LAUNCH_SLUG } from '../content/crystalBlush.js'
import Shop from './Shop.jsx'
import StudioCampaign from './StudioCampaign.jsx'
import './home.css'

const duo = quote(1, 1)
const photo = name => '/images/home/' + name + '.webp'
const productPath = product => '/product/' + product.slug

function ShopTile({ id, name, price, compareAt, href, image, selection, available, note, priceNote, offer }) {
  const { add } = useBag()
  return (
    <article id={id} className="lumi-tile">
      <Link to={href}>
        <div className="lumi-tile-visual">
          <img src={photo(image)} width="1254" height="1254" alt="" loading="lazy" />
          {available ? offer : <span className="lumi-unavailable">Sold out</span>}
        </div>
        <div className="lumi-tile-copy">
          <h2>{name}</h2>
          <div className="lumi-tile-price">
            <strong>{formatMoney(price)}</strong>
            {compareAt > price && <s><span className="sr-only">Original price </span>{formatMoney(compareAt)}</s>}
            {priceNote}
          </div>
          <p>{note}</p>
        </div>
      </Link>
      {available && (
        <button type="button" onClick={() => add(selection)} aria-label={'Add ' + name + ' to bag'}>
          <ShoppingCart aria-hidden="true" size={19} strokeWidth={1.5} />
          <span>Add to bag</span>
        </button>
      )}
    </article>
  )
}

function ShippingOffer({ children }) {
  return <span className="lumi-shipping-offer"><Truck size={15} aria-hidden="true" /> {children}</span>
}

function ProductRow({ blush, gloss, duoPath }) {
  const blushAvailable = availableStock(blush) > 0
  const glossAvailable = availableStock(gloss) > 0
  return (
    <section className="lumi-products" id="collection" aria-label="Shop products">
      <ShopTile name={blush.name} price={blush.price} href={productPath(blush)}
        selection={{ blush: 1 }} image="magic-blush-card-gray"
        offer={quote(1, 0).shipping === 0 && <ShippingOffer>Free shipping</ShippingOffer>}
        compareAt={blush.compare_at_price}
        available={blushAvailable} note="pH-adapting cheek blush" />
      {gloss && <ShopTile name={gloss.name} price={gloss.price} href={productPath(gloss)}
        selection={{ gloss: 1 }} image="magic-lip-gloss-card-gray"
        compareAt={gloss.compare_at_price}
        offer={canShipGlossPairFree(gloss) && <ShippingOffer>Buy 2 · Free shipping</ShippingOffer>}
        available={glossAvailable} note="High-shine rosy pink finish" />}
      {duoPath && <ShopTile id="duo" name="Set 2 Bundle" price={duo.total} href={duoPath}
        selection={{ blush: 1, gloss: 1 }} image="set-2-bundle-card-gray"
        offer={<span className="lumi-duo-offer"><DuoSavings /></span>}
        priceNote={<small>{formatMoney(DUO_REGULAR_VALUE)} value</small>}
        available={blushAvailable && glossAvailable} note="Magic Blush + Magic Lip Gloss" />}
    </section>
  )
}

function ProductStory({ id, product, image, kicker, cta, children }) {
  const href = productPath(product)
  return (
    <section className={'lumi-story lumi-' + id} id={id} aria-labelledby={id + '-heading'}>
      <Link to={href} className="lumi-story-photo">
        <img {...image} loading="lazy" />
      </Link>
      <div className="lumi-story-copy">
        <p className="lumi-kicker">{kicker}</p>
        <h2 id={id + '-heading'}>{product.name}</h2>
        <p className="lumi-story-description">{children}</p>
        <Link to={href} className="lumi-pill">
          {cta} <ArrowRight size={17} strokeWidth={1.5} aria-hidden="true" />
        </Link>
      </div>
    </section>
  )
}

function ProductStories({ blush, gloss }) {
  return (
    <>
      {gloss && (
        <ProductStory id="gloss" product={gloss} kicker="Gloss on the go" cta="Shop lip gloss"
          image={{
            src: photo('pink-bag'), width: 1182, height: 788,
            alt: 'Magic Lip Gloss and its flower charm clipped to a pink handbag',
          }}>
          Sheer peach-rose in the tube, glossy pink on your lips. Clip the flower charm to your bag for touch-ups.
        </ProductStory>
      )}
      <ProductStory id="shade" product={blush} kicker={BLUSH_SHADE} cta="Shop Magic Blush"
        image={{
          src: photo('magic-blush-swatch-gray'), width: 1536, height: 1024,
          alt: 'Clear Magic Blush compact beside a swatch fading from pale yellow to rosy pink',
        }}>
        This cherry-scented blush turns from pale yellow to rosy pink on your cheeks as it reacts to your skin’s natural pH.
        Made with jojoba oil, beeswax, aloe vera oil and vitamin E.
      </ProductStory>
    </>
  )
}

function BackToTop() {
  const [visible, setVisible] = useState(false)
  useEffect(() => {
    const collection = document.getElementById('collection')
    const onScroll = () => setVisible(window.scrollY > window.innerHeight &&
      collection?.getBoundingClientRect().bottom < window.innerHeight - 80)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])
  if (!visible) return null
  return (
    <button className="lumi-back" type="button" aria-label="Back to top"
      onClick={() => {
        document.querySelector('.lumi-shipping')?.focus({ preventScroll: true })
        window.scrollTo({ top: 0 })
      }}>
      <ChevronUp size={22} strokeWidth={1.5} />
    </button>
  )
}

export default function Home() {
  const { featured, products } = useStore()
  const { hash } = useLocation()
  const isLaunch = featured?.slug === LAUNCH_SLUG
  const gloss = products.find(p => p.kind === 'gloss')
  const showDuo = availableStock(featured) > 0 && availableStock(gloss) > 0
  const duoPath = gloss && productPath(gloss) + '?duo=1#order-form'
  // Only display the seasonal artwork while the prices printed on it are current.
  const holidayOffer = duo.total === 619 && duo.shipping === 0 && DUO_REGULAR_VALUE === 1188

  useEffect(() => {
    if (!hash || !isLaunch) return
    const frame = requestAnimationFrame(() => document.getElementById(hash.slice(1))?.scrollIntoView())
    return () => cancelAnimationFrame(frame)
  }, [hash, isLaunch])

  useSeo({
    title: isLaunch ? 'Magic Blush & Magic Lip Gloss' : 'Shop',
    description: 'Shop Magic Blush, Magic Lip Gloss and the Duo. Cash on delivery throughout the Philippines.',
  })

  if (!isLaunch) return <Shop />
  return (
    <div className="lumi-home">
      <StudioCampaign product={featured} gloss={gloss} holidayPath={holidayOffer && showDuo && duoPath} />
      <ProductRow blush={featured} gloss={gloss} duoPath={duoPath} />
      <ProductStories blush={featured} gloss={gloss} />
      <BackToTop />
    </div>
  )
}
