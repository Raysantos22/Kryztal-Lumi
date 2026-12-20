import { Link } from 'react-router-dom'
import { useBag } from '../lib/BagContext.jsx'
import { useStore } from '../lib/StoreContext.jsx'
import { availableStock, hasVariants, priceRange, primaryImage, productBadges, singleProductQuote } from '../lib/catalog.js'
import { formatMoney } from '../lib/format.js'
import { PriceBlock } from './OrderForm.jsx'
import { assetKeyForUrl, img, photoFit } from '../content/assets.js'
import { ImagePlaceholder, ProductBadges } from './ui.jsx'

export default function ProductCard({ product }) {
  const { settings } = useStore()
  const { add } = useBag()
  const prices = singleProductQuote(product)
  const image = primaryImage(product)
  const asset = image && assetKeyForUrl(image.url)
  const badges = productBadges(product, { lowStockThreshold: settings?.low_stock_threshold })
  const soldOut = availableStock(product) <= 0
  const { min, max } = priceRange(product)
  const variants = hasVariants(product)

  return (
    <article className="group relative flex flex-col" data-testid="product-card">
      <Link to={`/product/${product.slug}`} className="photo-frame relative block">
        {image ? (
          <img
            {...(asset ? img(asset, '(min-width: 1024px) 360px, 50vw') : {})}
            src={image.url}
            alt={image.alt || product.name}
            loading="lazy"
            className={`aspect-square h-auto w-full ${photoFit(image.url)} transition duration-500 group-hover:scale-[1.02] ${soldOut ? 'opacity-60' : ''}`}
          />
        ) : (
          <ImagePlaceholder className="aspect-square w-full" />
        )}
        <ProductBadges badges={badges} className="absolute top-3 left-3" />
      </Link>
      <div className="mt-4 flex flex-1 flex-col">
        <h3 className="font-display text-xl leading-tight text-noir sm:text-2xl">
          <Link to={`/product/${product.slug}`} className="hover:text-rose-700">
            {product.name}
          </Link>
        </h3>
        {product.subtitle && <p className="mt-0.5 text-sm text-muted">{product.subtitle}</p>}
        {min === max ? (
          <PriceBlock className="mt-3" price={min} compareAt={product.compare_at_price} />
        ) : <p className="mt-2 tabular-nums">{formatMoney(min)} – {formatMoney(max)}</p>}
        <p className="mt-1 mb-4 text-sm text-rose-700">
          {prices.shipping ? `+ ${formatMoney(prices.shipping)} shipping` : 'Free shipping'}
          {prices.shipping > 0 && product.stock >= 2 && <span className="block">2 for {formatMoney(singleProductQuote(product,2).total)} · Free shipping</span>}
        </p>
        <div className="mt-auto grid gap-3">
          {!soldOut && !variants && (
            <Link to={`/product/${product.slug}#order-form`} className="btn-solid w-full px-2">Order now</Link>
          )}
          {soldOut ? (
            <span className="btn-outline w-full px-2 cursor-default opacity-50">Sold out</span>
          ) : variants ? (
            <Link to={`/product/${product.slug}`} className="btn-outline w-full px-2">
              Choose {product.variant_label.toLowerCase()}
            </Link>
          ) : (
            <button
              type="button"
              className="btn-outline w-full px-2"
              onClick={() => add(prices)}
              aria-label={`Add ${product.name} to bag`}
            >
              Add to bag
            </button>
          )}
        </div>
      </div>
    </article>
  )
}
