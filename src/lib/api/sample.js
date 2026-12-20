import { product, settings } from '../../content/store.js'
import { totalFor } from '../pricing.js'
import { Simulation } from '../../../worker/simulation.js'

// This module is only used by the design preview. Never send data over the network.
export function createSampleApi() {
  const areas = new Simulation()
  const item = {...product, stock:200}
  return {
    async getSettings(){return {...settings,preview:true}},
    async listProducts(){return [item]},
    async getProduct(slug){return slug===item.slug ? item : null},
    async listCategories(){return []},
    async listCommunity(){return []},
    async listShippingZones(){return [{name:'Philippines',fee:0}]},
    locations:(...args)=>areas.locations(...args),
    async createOrder({qty}){
      const total = totalFor(qty)
      if (!total) throw Error('Choose one or two items.')
      const order_no='KL-DEMO-'+crypto.randomUUID().slice(0,8).toUpperCase()
      const order={order_no,created_at:new Date().toISOString(),quantity:qty,total,preview:true,status:'new'}
      try {sessionStorage.setItem('kl-sample:'+order_no, JSON.stringify(order))} catch { /* blocked */ }
      return order
    },
    async getOrder(ref,phone){
      if(phone!=='09000000000' || !/^KL-DEMO-[A-F0-9]{8}$/i.test(ref)) return null
      try {return JSON.parse(sessionStorage.getItem('kl-sample:'+ref.toUpperCase()))} catch { return null }
    },
  }
}
