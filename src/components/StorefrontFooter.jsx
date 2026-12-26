import { Link } from 'react-router-dom'
import { ArrowUpRight } from 'lucide-react'
import { useStore } from '../lib/StoreContext.jsx'
import { socialLinks } from '../lib/format.js'
import { SOCIAL_ICONS } from './icons.jsx'
import './storefront-footer.css'

const COPYRIGHT_YEAR = new Date().getFullYear()

const benefits = [
  {
    label: 'Guest checkout',
    drawing: (
      <>
        <path d="M15 21h34l3 34H12zM24 26V15a8 8 0 0 1 16 0v11" />
        <path d="M32 46c-2-2-8-6-8-10a4.5 4.5 0 0 1 8-2.6A4.5 4.5 0 0 1 40 36c0 4-6 8-8 10ZM50 6q0 6-5 6 5 0 5 6 0-6 5-6-5 0-5-6Z" />
      </>
    ),
  },
  {
    label: 'Cash on delivery',
    drawing: (
      <>
        <g transform="rotate(-12 32 32)">
          <rect x="8" y="18" width="47" height="28" rx="2" />
          <path d="M8 25q7 0 7-7m33 0q0 7 7 7M8 39q7 0 7 7m33 0q0-7 7-7M11 50h48V21" />
          <circle cx="31.5" cy="32" r="10" />
          <path d="M29.5 38V26.5h3a3.5 3.5 0 0 1 0 7h-3M27 29h11m-11 2.5h11" />
        </g>
        <path d="M15 6q0 6-5 6 5 0 5 6 0-6 5-6-5 0-5-6Z" />
      </>
    ),
  },
  {
    label: 'Shipping',
    to: '/shipping-returns',
    drawing: (
      <>
        <path d="m33 12-6-3-20 10v24l20 11 20-11v-4M7 19l20 10 9-4m-9 4v25M17 14l14 7" />
        <path d="M56 19c0 6-10 17-10 17S36 25 36 19a10 10 0 0 1 20 0Z" />
        <circle cx="46" cy="19" r="3.5" />
      </>
    ),
  },
]

const couriers = [
  { name: 'J&T Express', href: 'https://www.jtexpress.ph/track-and-trace' },
  { name: 'SPX Express', href: 'https://spx.ph/track' },
]

export function ShippingInfo({ heading: Heading = 'h2' }) {
  return (
    <section className="courier-info">
      <p className="text-xs font-medium uppercase underline underline-offset-4">Shipping</p>
      <Heading className="my-4 font-sans text-2xl leading-tight text-noir">Which courier will deliver my order?</Heading>
      <p>For deliveries in the Philippines, select your courier and enter your tracking number on its website.</p>
      <div className="mt-1 flex flex-wrap gap-x-6">
        {couriers.map(({ name, href }) => (
          <a key={name} href={href} target="_blank" rel="noopener noreferrer">
            {name} <ArrowUpRight size={15} aria-hidden="true" />
          </a>
        ))}
      </div>
    </section>
  )
}

export default function StorefrontFooter() {
  const { settings, products } = useStore()
  const socials = socialLinks(settings)
  const hasContact = settings?.contact_email || settings?.contact_phone || settings?.messenger_id ||
    settings?.whatsapp || settings?.viber

  return (
    <footer className="storefront-footer">
      <div className="storefront-footer__inner">
        <section>
          <h2>Shopping with Lumi</h2>
          <ul className="storefront-footer__benefits">
            {benefits.map(({ label, drawing, to }) => {
              const content = (
                <>
                  <svg viewBox="0 0 64 64" aria-hidden="true" fill="none" stroke="currentColor"
                    strokeWidth="1.45" strokeLinecap="round" strokeLinejoin="round">
                    {drawing}
                  </svg>
                  {label}
                </>
              )
              return <li key={label}>{to ? <Link to={to}>{content}</Link> : content}</li>
            })}
          </ul>
        </section>
        <div className="storefront-footer__links">
          <ShippingInfo />
          <nav aria-label="Footer">
            <div>
              <h2>Shop</h2>
              <Link to="/shop">Shop all</Link>
              {products.map(({ slug, name }) => <Link key={slug} to={'/product/' + slug}>{name}</Link>)}
            </div>
            <div>
              <h2>Information</h2>
              <Link to="/about">About us</Link>
              <Link to="/faq">FAQs</Link>
              <Link to="/shipping-returns">Shipping &amp; payment</Link>
              {hasContact && <Link to="/contact">Contact us</Link>}
            </div>
          </nav>
        </div>
        {socials.length > 0 && (
          <div className="storefront-footer__socials">
            {socials.map(({ key, href, label }) => {
              const Icon = SOCIAL_ICONS[key]
              return (
                <a key={key} href={href} target="_blank" rel="noreferrer" aria-label={label}>
                  <Icon className="size-5" />
                </a>
              )
            })}
          </div>
        )}
      </div>
      <p className="storefront-footer__copyright">
        © {COPYRIGHT_YEAR} {settings?.store_name || 'Kryztal Lumi'}. All rights reserved.
      </p>
    </footer>
  )
}
