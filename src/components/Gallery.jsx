// Product photo gallery: swipeable strip (scroll-snap) with arrow buttons,
// thumbnails, and a zoom dialog (keyboard: ←/→ to browse, Esc to close).
import { useCallback, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { ChevronLeft, ChevronRight, X, ZoomIn } from 'lucide-react'
import { ASSETS, assetKeyForUrl, img, photoFit } from '../content/assets.js'
import { useDialog } from '../lib/useDialog.js'
import { ImagePlaceholder } from './ui.jsx'

const reducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

// srcset for images that come from content/assets.js
function imgProps(image, sizes) {
  const key = assetKeyForUrl(image.url)
  return key ? { ...img(key, sizes), src: image.url } : { src: image.url }
}

function ZoomDialog({ images, index, setIndex, name, onClose }) {
  const closeRef = useRef(null)
  const ref = useDialog(true, onClose, closeRef)
  const [zoomed, setZoomed] = useState(false)
  const [origin, setOrigin] = useState('50% 50%')
  const image = images[index]
  const go = useCallback((d) => {
    setZoomed(false)
    setIndex((i) => (i + d + images.length) % images.length)
  }, [images.length, setIndex])

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'ArrowRight') go(1)
      if (e.key === 'ArrowLeft') go(-1)
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [go])

  const toggleZoom = (e) => {
    const r = e.currentTarget.querySelector('img').getBoundingClientRect()
    const percent = (v) => Math.max(0, Math.min(100, v * 100))
    setOrigin(e.detail ? `${percent((e.clientX - r.left) / r.width)}% ${percent((e.clientY - r.top) / r.height)}%` : '50% 50%')
    setZoomed((z) => !z)
  }

  return (
    <div className="fixed inset-0 z-[70] bg-ivory" ref={ref} role="dialog" aria-modal="true" aria-label={`${name} photos`}>
      <div className="flex h-full flex-col">
        <div className="flex items-center justify-between px-4 py-3">
          <p className="text-sm text-muted" aria-live="polite">
            Photo {index + 1} of {images.length}
          </p>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-white text-noir ring-1 ring-rose-100 hover:bg-blush-100"
            aria-label="Close photos"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="relative min-h-0 flex-1 overflow-hidden">
          <button
            type="button"
            onClick={toggleZoom}
            className={`flex h-full w-full items-center justify-center p-2 ${zoomed ? 'cursor-zoom-out' : 'cursor-zoom-in'}`}
            aria-label={zoomed ? 'Zoom out' : 'Zoom in'}
          >
            <img
              {...imgProps(image, zoomed ? '220vw' : '100vw')}
              alt={image.alt || name}
              className={`aspect-square w-[min(95vw,74dvh)] max-w-full ${photoFit(image.url)} transition-transform duration-200`}
              style={{ transform: zoomed ? 'scale(2.2)' : 'none', transformOrigin: origin }}
            />
          </button>
          {images.length > 1 && (
            <>
              <button type="button" onClick={() => go(-1)} className="absolute left-3 bottom-2 inline-flex h-12 w-12 items-center justify-center rounded-full bg-white/90 text-noir shadow ring-1 ring-rose-100 hover:bg-white landscape:top-1/2 landscape:-translate-y-1/2" aria-label="Previous photo">
                <ChevronLeft className="h-6 w-6" />
              </button>
              <button type="button" onClick={() => go(1)} className="absolute right-3 bottom-2 inline-flex h-12 w-12 items-center justify-center rounded-full bg-white/90 text-noir shadow ring-1 ring-rose-100 hover:bg-white landscape:top-1/2 landscape:-translate-y-1/2" aria-label="Next photo">
                <ChevronRight className="h-6 w-6" />
              </button>
            </>
          )}
        </div>
        <p className="px-4 py-3 text-center text-sm text-muted">{image.alt}</p>
      </div>
    </div>
  )
}

export default function Gallery({ images, name }) {
  const [active, setActive] = useState(0)
  const [zoom, setZoom] = useState(false)
  const strip = useRef(null)
  const thumbs = useRef(null)

  const scrollTo = useCallback((i) => {
    const el = strip.current
    if (!el) return
    el.scrollTo({ left: i * el.clientWidth, behavior: reducedMotion() ? 'auto' : 'smooth' })
  }, [])

  // Scroll just the thumbnail row. scrollIntoView would also move the
  // whole page on short screens as soon as the gallery mounted.
  useEffect(() => {
    const row = thumbs.current
    const thumb = row?.children[active]
    if (!thumb || row.scrollWidth <= row.clientWidth) return
    const bounds = row.getBoundingClientRect()
    const target = thumb.getBoundingClientRect()
    const dx = target.left < bounds.left ? target.left - bounds.left : Math.max(0, target.right - bounds.right)
    if (dx) row.scrollBy({ left: dx, behavior: reducedMotion() ? 'auto' : 'smooth' })
  }, [active])

  if (!images.length) return <ImagePlaceholder className="aspect-square w-full rounded-2xl" />

  const onScroll = () => {
    const el = strip.current
    if (el?.clientWidth) setActive(Math.max(0, Math.min(images.length - 1, Math.round(el.scrollLeft / el.clientWidth))))
  }
  const openZoom = (i) => {
    setActive(i)
    setZoom(true)
  }
  const closeZoom = () => {
    setZoom(false)
    requestAnimationFrame(() => scrollTo(active))
  }

  return (
    <div role="region" aria-roledescription="carousel" aria-label={`${name} photos`}>
      <div className="photo-frame relative">
        <div ref={strip} onScroll={onScroll} className="no-scrollbar flex snap-x snap-mandatory overflow-x-auto" data-testid="gallery-strip">
          {images.map((image, i) => {
            const p = imgProps(image, '(min-width: 1152px) 520px, (min-width: 768px) 50vw, 100vw')
            return (
            <button
              key={image.id || i}
              type="button"
              onClick={() => openZoom(i)}
              className="relative w-full shrink-0 snap-center cursor-zoom-in"
              aria-label={`Zoom photo ${i + 1} of ${images.length}: ${image.alt || name}`}
              tabIndex={i === active ? 0 : -1}
            >
              <img
                {...p}
                alt={image.alt || name}
                width={p.width || 1200}
                height={p.height || 1200}
                className={`aspect-square h-auto w-full ${photoFit(image.url)}`}
                loading={i === 0 ? 'eager' : 'lazy'}
                fetchPriority={i === 0 ? 'high' : undefined}
                data-testid={i === active ? 'product-main-image' : undefined}
              />
            </button>
            )
          })}
        </div>
        <span className="pointer-events-none absolute top-3 right-3 inline-flex h-9 w-9 items-center justify-center rounded-full bg-white/90 text-noir shadow-sm ring-1 ring-rose-100" aria-hidden="true">
          <ZoomIn className="h-4 w-4" />
        </span>
        {images.length > 1 && (
          <>
            <button
              type="button"
              onClick={() => scrollTo(Math.max(0, active - 1))}
              disabled={active === 0}
              className="absolute top-1/2 left-2 hidden h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-noir shadow-sm ring-1 ring-rose-100 transition hover:bg-white disabled:opacity-0 md:inline-flex"
              aria-label="Previous photo"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={() => scrollTo(Math.min(images.length - 1, active + 1))}
              disabled={active === images.length - 1}
              className="absolute top-1/2 right-2 hidden h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-noir shadow-sm ring-1 ring-rose-100 transition hover:bg-white disabled:opacity-0 md:inline-flex"
              aria-label="Next photo"
            >
              <ChevronRight className="h-5 w-5" />
            </button>
          </>
        )}
      </div>

      {images.length > 1 && (
        <div
          ref={thumbs}
          className="no-scrollbar mx-auto mt-3 flex max-w-sm justify-center-safe gap-3 overflow-x-auto p-1 sm:gap-4"
          role="group"
          aria-label="Choose a photo"
        >
          {images.map((image, i) => {
            const label = ASSETS[assetKeyForUrl(image.url)]?.label
            return (
              <button
                key={image.id || i}
                type="button"
                onClick={() => scrollTo(i)}
                className={`group min-w-14 max-w-20 flex-1 text-xs font-medium ${i === active ? 'text-rose-800' : 'text-muted'}`}
                aria-label={`Show photo ${i + 1}${label ? ': ' + label : ''}`}
                aria-current={i === active ? 'true' : undefined}
              >
                <img
                  {...imgProps(image, '80px')}
                  alt=""
                  className={`aspect-square h-auto w-full rounded-lg bg-white ring-offset-2 ring-offset-ivory transition ${photoFit(image.url)} ${
                    i === active ? 'ring-2 ring-rose-500' : 'ring-1 ring-rose-100 group-hover:ring-rose-300'
                  }`}
                  loading="lazy"
                />
                {label && <span className="mt-2 block">{label}</span>}
              </button>
            )
          })}
        </div>
      )}
      {zoom && createPortal(
        <ZoomDialog images={images} index={active} setIndex={setActive} name={name} onClose={closeZoom} />,
        document.body,
      )}
    </div>
  )
}
