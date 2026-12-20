import { createSampleApi } from './sample.js'
import { stockedProducts, settings } from '../../content/store.js'
import { SHIPPING } from '../pricing.js'
import { ApiError } from './errors.js'

async function request(path, body) {
  let response, data
  try {
    response = await fetch('/api/' + path, {
      cache:'no-store', redirect:'error', signal:AbortSignal.timeout(body ? 30000 : 12000),
      ...(body ? {method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)} : {}),
    })
    data = await response.json()
  } catch {
    throw new ApiError(path === 'orders'
      ? 'We could not confirm the order. Keep this tab open and retry with the same details.'
      : 'The shop could not be reached. Please try again.')
  }
  if (!response.ok) throw new ApiError(data.message || 'Please try again.',{hint:data.code,code:response.status})
  return data
}

let pendingCatalog
async function inventory() {
  if (!pendingCatalog) {
    pendingCatalog=request('catalog').finally(()=>{pendingCatalog=null})
  }
  return pendingCatalog
}

// A key survives retries and refreshes in this tab. Only a confirmed receipt
// retires it, so a lost reply cannot silently create a second order.
const slot = 'kl-pos-checkout-v1'
let checkoutKey
function getKey() {
  try { checkoutKey ||= sessionStorage.getItem(slot) } catch { /* memory only */ }
  checkoutKey ||= crypto.randomUUID()
  try { sessionStorage.setItem(slot, checkoutKey) } catch { /* memory only */ }
  return checkoutKey
}

const checkoutApi = {
  async getSettings() {return {...settings,preview:(await inventory()).preview}},
  async listProducts() {return stockedProducts(await inventory())},
  async getProduct(slug) {
    return (await api.listProducts()).find(p=>p.slug===slug) || null
  },
  async listCategories() {return []},
  async listCommunity() {return []},
  async listShippingZones() {return [{name:'Philippines',fee:SHIPPING}]},
  async locations(level,province='',city='') {
    return request('locations?' + new URLSearchParams({level,province,city}))
  },
  async createOrder(body) {
    const order = await request('orders',{...body,key:getKey()})
    if (!order?.order_no) throw new ApiError('We could not confirm this order yet.')
    checkoutKey = undefined
    try {sessionStorage.removeItem(slot)} catch { /* memory only */ }
    return order
  },
  async getOrder(ref,phone) {return request('track',{ref,phone})},
}

export const api = import.meta.env.KL_SAMPLE ? createSampleApi() : checkoutApi
