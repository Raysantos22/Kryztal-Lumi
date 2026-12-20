import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { useStore } from './StoreContext.jsx'
import { bagQuote, resolveBag } from './catalog.js'

// The shopping bag lives in this browser (localStorage). Only ids and
// quantities are stored; prices always come from the current catalogue,
// and the server re-prices everything when the order is placed.
const BagContext = createContext(null)
const KEY = 'kl-magic-bag-v2'
const MAX_LINES = 20

function load() {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || '[]')
    if (!Array.isArray(raw)) return []
    return raw
      .filter((l) => l && typeof l.product_id === 'string' && Number.isInteger(l.quantity) && l.quantity > 0)
      .map((l) => ({ product_id: l.product_id, variant_id: l.variant_id || null, quantity: l.quantity }))
      .slice(0, MAX_LINES)
  } catch {
    return []
  }
}

const same = (a, b) => a.product_id === b.product_id && (a.variant_id || null) === (b.variant_id || null)

export function BagProvider({ children }) {
  const { products } = useStore()
  const [lines, setLines] = useState(load)
  const [open, showDrawer] = useState(false)
  const [message, setMessage] = useState('')
  const setOpen = useCallback(next => {
    setMessage('')
    showDrawer(next)
  }, [])

  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(lines))
    } catch {
      /* storage blocked: bag lasts for this visit */
    }
  }, [lines])

  // Keep tabs in sync.
  useEffect(() => {
    const onStorage = (e) => e.key === KEY && setLines(load())
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])

  // Add a selection as a unit. If either line would exceed a limit, leave
  // the original bag intact and tell the shopper what needs to change.
  const add = (selection) => {
    const next = [...lines]
    for (const product of products) {
      const quantity = selection[product.kind]
      if (!quantity) continue
      const line = { product_id: product.id, variant_id: null, quantity }
      const index = next.findIndex(l => same(l, line))
      if (index === -1) next.push(line)
      else next[index] = { ...line, quantity: next[index].quantity + quantity }
    }
    const resolved = resolveBag(next, products)
    const issue = resolved.find(item => item.problem)
    if (issue || !bagQuote(resolved)) {
      const detail = issue?.product ? `${issue.product.name} · ${issue.problem}.` : 'Review the items below.'
      setMessage(`Your bag is unchanged. ${detail}`)
    } else {
      setMessage('')
      setLines(next)
    }
    showDrawer(true)
  }

  const setQuantity = useCallback((productId, variantId, quantity) => {
    setMessage('')
    setLines((ls) =>
      quantity <= 0
        ? ls.filter((l) => !same(l, { product_id: productId, variant_id: variantId }))
        : ls.map((l) => (same(l, { product_id: productId, variant_id: variantId }) ? { ...l, quantity } : l)),
    )
  }, [])

  const remove = useCallback((productId, variantId) => setQuantity(productId, variantId, 0), [setQuantity])
  const clear = useCallback(() => setLines([]), [])

  const items = useMemo(() => resolveBag(lines, products), [lines, products])
  const count = lines.reduce((n, l) => n + l.quantity, 0)
  const prices = bagQuote(items)
  const hasProblems = !prices || items.some((i) => i.problem)

  return (
    <BagContext.Provider
      value={{ lines, items, count, prices, hasProblems, add, setQuantity, remove, clear, open, setOpen, message }}
    >
      {children}
    </BagContext.Provider>
  )
}

// eslint-disable-next-line react-refresh/only-export-components
export function useBag() {
  const ctx = useContext(BagContext)
  if (!ctx) throw new Error('useBag must be used inside <BagProvider>')
  return ctx
}
