import { stockedProducts, settings } from '../../content/store.js'
import { quote, SHIPPING } from '../pricing.js'
import { Simulation } from '../../../worker/simulation.js'

// This module is only used by the design preview. Never send data over the network.
export function createSampleApi() {
  const areas = new Simulation()
  const items = stockedProducts({stock:200,glossStock:200,preview:true})
  return {
    async getSettings(){return {...settings,preview:true}},
    async listProducts(){return items},
    async getProduct(slug){return items.find(p=>p.slug===slug) || null},
    async listCategories(){return []},
    async listCommunity(){return []},
    async listShippingZones(){return [{name:'Philippines',fee:SHIPPING}]},
    locations:(...args)=>areas.locations(...args),
    async createOrder({blush,gloss}){
      const prices = quote(blush,gloss)
      if (!prices) throw Error('Check the quantity of each item.')
      const {qty,shipping,total} = prices
      const order_no='KL-DEMO-'+crypto.randomUUID().slice(0,8).toUpperCase()
      const order={order_no,created_at:new Date().toISOString(),blush,gloss,quantity:qty,shipping,total,preview:true,status:'new'}
      try {sessionStorage.setItem('kl-sample:'+order_no, JSON.stringify(order))} catch { /* blocked */ }
      return order
    },
    async getOrder(ref,phone){
      if(phone!=='09000000000' || !/^KL-DEMO-[A-F0-9]{8}$/i.test(ref)) return null
      try {return JSON.parse(sessionStorage.getItem('kl-sample:'+ref.toUpperCase()))} catch { return null }
    },
  }
}
