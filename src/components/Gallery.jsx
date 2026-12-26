// Swipeable product media and a zoom dialog (←/→ to browse, Esc to close).
import { useCallback, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { ChevronLeft, ChevronRight, Play, X, ZoomIn } from 'lucide-react'
import { ASSETS, assetKeyForUrl, img, photoFit } from '../content/assets.js'
import { useDialog } from '../lib/useDialog.js'
import { ImagePlaceholder } from './ui.jsx'

const reducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

// srcset for images that come from content/assets.js
function imgProps(image, sizes) {
  const key = assetKeyForUrl(image.url)
  return key ? { ...img(key, sizes), src: image.url } : { src: image.url }
}

function VideoSlide({ image, active = true, className }) {
  const player = useRef(null)
  const [started, setStarted] = useState(false)
  const [failed, setFailed] = useState(false)
  const description = image.alt || ASSETS[assetKeyForUrl(image.url)]?.alt || 'Product video'

  useEffect(() => {
    const video = player.current
    if (active) return () => video.pause()
  }, [active])

  const play = () => {
    const video = player.current
    setStarted(true)
    video.focus({ preventScroll: true })
    video.play().catch((err) => {
      // Leaving the slide while the video is buffering cancels play().
      if (err.name !== 'AbortError') setFailed(true)
    })
  }

  return (
    <div className={`relative ${className}`} inert={!active}>
      <video
        ref={player}
        src={image.video}
        poster={image.url}
        aria-label={description}
        className="absolute inset-0 size-full object-contain focus-visible:outline-offset-[-3px]"
        muted
        playsInline
        preload="none"
        controls={started}
        tabIndex={started ? 0 : -1}
        onError={() => setFailed(true)}
      />
      {!started && !failed && (
        <button
          type="button"
          aria-label="Play video"
          onClick={play}
          className="group absolute inset-0 flex cursor-pointer items-end justify-center pb-[8%] focus-visible:outline-offset-[-3px]"
        >
          <span className="inline-flex min-h-11 items-center gap-2 rounded-full bg-white/95 px-5 text-sm font-medium text-rose-900 shadow-md transition-colors group-hover:bg-white">
            <Play aria-hidden="true" className="size-4 fill-current" />
            Play video
          </span>
        </button>
      )}
      {failed && <p role="status" className="absolute inset-x-0 top-1/2 -translate-y-1/2 bg-white/90 p-3 text-center text-sm text-muted">Video unavailable</p>}
    </div>
  )
}

function ZoomDialog({ images, index, setIndex, name, label, onClose }) {
  const closeRef = useRef(null)
  const ref = useDialog(true, onClose, closeRef)
  const [zoomed, setZoomed] = useState(false)
  const [origin, setOrigin] = useState('50% 50%')
  const image = images[index]
  const navPosition = image.video ? 'top-1/2 -translate-y-1/2' : 'bottom-2 landscape:top-1/2 landscape:-translate-y-1/2'
  const navClass = `absolute inline-flex size-12 items-center justify-center rounded-full bg-white/90 text-noir shadow ring-1 ring-rose-100 hover:bg-white ${navPosition}`
  const go = useCallback((d) => {
    setZoomed(false)
    setIndex((i) => (i + d + images.length) % images.length)
  }, [images.length, setIndex])

  // Switching media with an arrow key can unmount the focused zoom/play button.
  useEffect(() => {
    if (!ref.current?.contains(document.activeElement)) closeRef.current?.focus({ preventScroll: true })
  }, [index, ref])

  useEffect(() => {
    const onKey = (e) => {
      if (e.target.tagName === 'VIDEO') return // Native controls use arrows to seek.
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
    <div className="fixed inset-0 z-[70] bg-ivory" ref={ref} role="dialog" aria-modal="true" aria-label={label}>
      <div className="flex h-full flex-col">
        <div className="flex items-center justify-between px-4 py-3">
          <p className="text-sm text-muted" aria-live="polite">
            {image.video ? 'Video' : 'Photo'} {index + 1} of {images.length}
          </p>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-white text-noir ring-1 ring-rose-100 hover:bg-blush-100"
            aria-label="Close gallery"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="relative min-h-0 flex-1 overflow-hidden">
          {image.video ? (
            <VideoSlide key={image.video} image={image} className="mx-auto h-full max-w-[95vw]" />
          ) : (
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
          )}
          {images.length > 1 && (
            <>
              <button type="button" onClick={() => go(-1)} className={`left-3 ${navClass}`} aria-label="Previous item">
                <ChevronLeft className="h-6 w-6" />
              </button>
              <button type="button" onClick={() => go(1)} className={`right-3 ${navClass}`} aria-label="Next item">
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

export default function Gallery({ images, name, lazy = false }) {
  const [active, setActive] = useState(0)
  const [zoom, setZoom] = useState(false)
  const strip = useRef(null)
  const thumbs = useRef(null)

  const scrollTo = useCallback((i, instant = false) => {
    const el = strip.current
    if (!el) return
    el.scrollTo({ left: i * el.clientWidth, behavior: instant || reducedMotion() ? 'instant' : 'smooth' })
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

  const galleryLabel = images.some(image => image.video) ? `${name} photos and video` : `${name} photos`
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
    requestAnimationFrame(() => {
      scrollTo(active, true)
      const slide = strip.current?.children[active]
      const target = slide?.querySelector('button, video[controls]') || slide
      target?.focus({ preventScroll: true })
    })
  }
  const onThumbKey = (e, i) => {
    const next = {
      ArrowLeft: (i + images.length - 1) % images.length,
      ArrowRight: (i + 1) % images.length,
      Home: 0,
      End: images.length - 1,
    }[e.key]
    if (next === undefined) return
    e.preventDefault()
    thumbs.current.children[next].focus({ preventScroll: true })
    scrollTo(next, true)
  }

  return (
    <div role="region" aria-roledescription="carousel" aria-label={galleryLabel}>
      <div className="photo-frame relative">
        <div ref={strip} onScroll={onScroll} className="no-scrollbar flex snap-x snap-mandatory overflow-x-auto" data-testid="gallery-strip">
          {images.map((image, i) => {
            if (image.video) return (
              <VideoSlide
                key={image.id || i}
                image={image}
                active={i === active && !zoom}
                className="aspect-square w-full shrink-0 snap-center"
              />
            )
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
                loading={!lazy && i === 0 ? 'eager' : 'lazy'}
                fetchPriority={!lazy && i === 0 ? 'high' : undefined}
                data-testid={i === active ? 'product-main-image' : undefined}
              />
            </button>
            )
          })}
        </div>
        {!images[active]?.video && (
          <span className="pointer-events-none absolute top-3 right-3 grid size-8 place-items-center rounded-full bg-white/90 text-rose-900" aria-hidden="true">
            <ZoomIn className="size-[18px]" strokeWidth={1.5} />
          </span>
        )}
      </div>

      {images.length > 1 && (
        <div
          ref={thumbs}
          className="no-scrollbar mt-2 flex justify-center-safe gap-1 overflow-x-auto py-1 min-[360px]:gap-2 lg:gap-3"
          role="group"
          aria-label="Choose product media"
        >
          {images.map((image, i) => {
            const label = ASSETS[assetKeyForUrl(image.url)]?.label || (image.video ? 'Video' : '')
            return (
              <button
                key={image.id || i}
                type="button"
                onClick={() => scrollTo(i)}
                onKeyDown={(e) => onThumbKey(e, i)}
                className={`group min-h-11 min-w-11 max-w-16 flex-1 cursor-pointer rounded-lg text-[11px] leading-4 transition-colors focus-visible:outline-offset-[-2px] sm:max-w-20 sm:text-xs ${
                  i === active ? 'font-medium text-rose-700' : 'text-muted hover:text-rose-700'
                }`}
                aria-label={image.video ? `Show video ${i + 1}` : `Show photo ${i + 1}${label ? ': ' + label : ''}`}
                aria-current={i === active ? 'true' : undefined}
              >
                <span className={`relative block rounded-xl border p-0.5 transition-colors ${
                  i === active ? 'border-rose-600' : 'border-transparent group-hover:border-rose-300'
                }`}>
                  <img
                    {...imgProps(image, '(min-width: 640px) 74px, 58px')}
                    alt=""
                    className={`aspect-square w-full rounded-[9px] ${photoFit(image.url)}`}
                    loading="lazy"
                  />
                  {image.video && (
                    <span className="absolute right-1 bottom-1 grid size-4 place-items-center rounded-full bg-white/95 text-rose-800 shadow-sm sm:size-5">
                      <Play aria-hidden="true" className="ml-px size-2.5 fill-current sm:size-3" />
                    </span>
                  )}
                </span>
                {label && <span className="mt-1 block whitespace-nowrap">{label}</span>}
              </button>
            )
          })}
        </div>
      )}
      {zoom && createPortal(
        <ZoomDialog images={images} index={active} setIndex={setActive} name={name} label={galleryLabel} onClose={closeZoom} />,
        document.body,
      )}
    </div>
  )
}
