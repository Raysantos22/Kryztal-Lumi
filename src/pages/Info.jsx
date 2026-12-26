// Customer-facing information from the approved store settings.
import { Link } from 'react-router-dom'
import { Mail, MessageCircle, Phone } from 'lucide-react'
import { useStore } from '../lib/StoreContext.jsx'
import { useSeo } from '../lib/useSeo.js'
import { messengerLink, socialLinks, telLink, viberLink, whatsappLink } from '../lib/format.js'
import { img } from '../content/assets.js'
import { ShippingInfo } from '../components/StorefrontFooter.jsx'
import { Eyebrow, PageHeader } from '../components/ui.jsx'
import { SOCIAL_ICONS, Sparkle } from '../components/icons.jsx'

function Prose({ children }) {
  return <div className="space-y-4 leading-relaxed whitespace-pre-line text-ink/85">{children}</div>
}

export function About() {
  const { settings, products } = useStore()
  const only = products.length === 1 ? products[0] : null
  useSeo({ title: 'About', description: 'Discover Magic Blush and Magic Lip Gloss by Kryztal Lumi.' })
  return (
    <div className="pb-20">
      <PageHeader eyebrow="Our story" title="About Kryztal Lumi">
        {settings?.tagline}
      </PageHeader>
      <div className="container-page grid gap-12 py-14 md:grid-cols-[1fr_1.2fr] md:items-center">
        <div className="overflow-hidden rounded-3xl bg-pearl">
          <img {...img('compactTop', '(min-width: 768px) 45vw, 100vw')} loading="lazy" className="aspect-square h-auto w-full object-cover object-[50%_46.5%]" />
        </div>
        <div>
          <Eyebrow>Kryztal · Lumi</Eyebrow>
          <h2 className="mt-3 font-display text-4xl text-noir">A rosy tint for your cheeks</h2>
          <div className="mt-5">
            <Prose>{settings?.about}</Prose>
          </div>
          <ul className="mt-8 grid gap-4 sm:grid-cols-3">
            {[
              ['One compact', 'A cheek blush with a soft, dewy finish.'],
              ['Easy to order', 'Order online without an account and pay on delivery.'],
              ['Nationwide delivery', 'We ship throughout the Philippines.'],
            ].map(([t, b]) => (
              <li key={t} className="border-t border-rose-300 pt-4">
                <h3 className="font-sans text-sm font-semibold text-noir">{t}</h3>
                <p className="mt-2 text-sm text-muted">{b}</p>
              </li>
            ))}
          </ul>
          <Link to={only ? `/product/${only.slug}` : '/shop'} className="btn-solid mt-10">
            {only ? `Shop ${only.name}` : 'Shop the collection'}
          </Link>
        </div>
      </div>
    </div>
  )
}

export function Faq() {
  const { settings } = useStore()
  const faq = settings?.faq || []
  useSeo({
    title: 'FAQ',
    description: 'Answers about Magic Blush, Magic Lip Gloss, the Duo, cash on delivery and shipping.',
    jsonLd: faq.length
      ? {
          '@context': 'https://schema.org',
          '@type': 'FAQPage',
          mainEntity: faq.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })),
        }
      : null,
  })
  return (
    <div className="pb-20">
      <PageHeader eyebrow="Help" title="Frequently asked questions" />
      <div className="container-page max-w-3xl py-12">
        {faq.length === 0 ? (
          <p className="text-center text-muted">No questions yet.</p>
        ) : (
          <div className="divide-y divide-rose-200 border-y border-rose-200">
            {faq.map((f, i) => (
              <details key={i} className="group py-5" open={i === 0}>
                <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-4 text-lg font-medium text-noir">
                  {f.q}
                  <span className="text-2xl text-rose-500 transition group-open:rotate-45" aria-hidden="true">
                    +
                  </span>
                </summary>
                <p className="mt-3 leading-relaxed whitespace-pre-line text-muted">{f.a}</p>
              </details>
            ))}
          </div>
        )}
        <p className="mt-10 text-center text-muted">
          Have a tracking number? <Link to="/shipping-returns" className="text-rose-700 underline underline-offset-2">Find your courier</Link>.
        </p>
      </div>
    </div>
  )
}

export function ShippingReturns() {
  const { settings } = useStore()
  useSeo({ title: 'Shipping & payment', description: 'Shipping rates and cash on delivery in the Philippines.' })

  return (
    <div className="bg-white">
      <div className="mx-auto max-w-3xl space-y-8 px-6 py-12 sm:py-16">
        <ShippingInfo heading="h1" />
        <section>
          <h2 className="border-t border-rose-100 pt-6 font-sans text-xl text-noir">Shipping rates</h2>
          <p className="mt-3 leading-relaxed text-ink">{settings?.shipping_policy}</p>
        </section>
        {settings?.cod_enabled && (
          <section>
            <h2 className="border-t border-rose-100 pt-6 font-sans text-xl text-noir">Cash on delivery</h2>
            <p className="mt-3 leading-relaxed text-ink">Pay the courier in cash when your parcel arrives. You can review the full amount at checkout.</p>
          </section>
        )}
        {settings?.returns_policy && (
          <section>
            <h2 className="border-t border-rose-100 pt-6 font-sans text-xl text-noir">Returns &amp; exchanges</h2>
            <div className="mt-4"><Prose>{settings.returns_policy}</Prose></div>
          </section>
        )}
      </div>
    </div>
  )
}

export function Contact() {
  const { settings } = useStore()
  useSeo({ title: 'Contact', description: 'Get in touch with Kryztal Lumi.' })
  const methods = [
    settings?.messenger_id && { icon: MessageCircle, label: 'Messenger', value: 'Chat with us', href: messengerLink(settings) },
    settings?.contact_email && { icon: Mail, label: 'Email', value: settings.contact_email, href: `mailto:${settings.contact_email}` },
    settings?.contact_phone && { icon: Phone, label: 'Phone / SMS', value: settings.contact_phone, href: telLink(settings.contact_phone) },
    settings?.viber && { icon: Phone, label: 'Viber', value: settings.viber, href: viberLink(settings.viber) },
    settings?.whatsapp && { icon: Phone, label: 'WhatsApp', value: settings.whatsapp, href: whatsappLink(settings.whatsapp) },
  ].filter(Boolean)
  const socials = socialLinks(settings)

  return (
    <div className="pb-20">
      <PageHeader eyebrow="Help" title={methods.length || socials.length ? "Contact us" : "Order help"} />
      <div className="container-page max-w-3xl py-12">
        {methods.length === 0 && socials.length === 0 ? (
          <div className="rounded-xl bg-blush-50 p-8 text-center" data-testid="contact-empty">
            <Sparkle className="mx-auto h-8 w-8 text-rose-500" />
            <p className="mt-4 text-noir">Questions about our products? <Link to="/faq" className="underline">Read our FAQs</Link>.</p>
            <p className="mt-2 text-sm text-muted">
              Have a tracking number? <Link to="/shipping-returns" className="underline">Find your courier</Link>.
            </p>
          </div>
        ) : (
          <ul className="grid gap-4 sm:grid-cols-2">
            {methods.map(({ icon: Icon, label, value, href }) => (
              <li key={label}>
                <a href={href} target={href?.startsWith('http') ? '_blank' : undefined} rel="noreferrer"
                  className="flex items-center gap-4 rounded-xl bg-white p-5 shadow-sm ring-1 ring-rose-100 transition hover:ring-rose-300">
                  <Icon className="h-6 w-6 text-rose-600" aria-hidden="true" />
                  <span>
                    <span className="block tracked-caps text-[0.65rem] text-muted">{label}</span>
                    <span className="text-noir">{value}</span>
                  </span>
                </a>
              </li>
            ))}
            {socials.map((l) => {
              const Icon = SOCIAL_ICONS[l.key]
              return (
                <li key={l.key}>
                  <a href={l.href} target="_blank" rel="noreferrer"
                    className="flex items-center gap-4 rounded-xl bg-white p-5 shadow-sm ring-1 ring-rose-100 transition hover:ring-rose-300">
                    <Icon className="h-6 w-6 text-rose-600" />
                    <span>
                      <span className="block tracked-caps text-[0.65rem] text-muted">{l.label}</span>
                      <span className="text-noir">Follow us</span>
                    </span>
                  </a>
                </li>
              )
            })}
          </ul>
        )}
        <p className="mt-10 text-center text-sm text-muted">
          For order updates, have your order number ready.
        </p>
      </div>
    </div>
  )
}
