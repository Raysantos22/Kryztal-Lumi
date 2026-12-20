import { SINGLE } from '../src/lib/pricing.js'
const unique = (rows, description) => {
  if (rows.length !== 1 || !/^[\w-]{1,90}$/.test(String(rows[0]?.id || ''))) throw new Error('Select exactly one ' + description + ' in POS before connecting.')
  return String(rows[0].id)
}
export function selectCatalog(data,shop) {
  if (data.shops.length !== 1 || data.shops[0].id !== shop ||
     data.shops[0].name.trim().toUpperCase() !== 'KRYZTAL LUMI') throw new Error('Shop does not match KRYZTAL LUMI.')
  const warehouses=data.warehouses.filter(w=>w.name.trim().toLowerCase() === 'default warehouse')
  const variations=data.variations.filter(v=>v.price===SINGLE && /^Kryztal Lumi Magic Blush Lip Balm(?:$| · )/i.test(v.name)
    && (!v.productCode || v.productCode === 'KL-MAGIC-BLUSH')
    && (!v.sku || v.sku === 'prry6wvb'))
  return {shop,warehouse:unique(warehouses,'Default warehouse'),variation:unique(variations,'Magic Blush variation at PHP 549')}
}
