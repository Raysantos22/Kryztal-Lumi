import { CheckoutError, digest } from '../worker/checkout.js'

// All writes commit independently. No open transaction around a network call to POS.
export class Ledger {
  constructor(db, shop, {saveOrders=false}={}) {
    this.db = db
    this.shop = shop
    this.saveOrders = saveOrders
  }

  async allow(ip) {
    const token = await digest(JSON.stringify([this.shop, Math.floor(Date.now()/60000), ip]))
    const {rows} = await this.db.query(`
      WITH expired AS (DELETE FROM lumi_checkout.limits WHERE expires < now())
      INSERT INTO lumi_checkout.limits AS l (token,hits,expires) VALUES ($1,1,now()+interval '2 minutes')
      ON CONFLICT (token) DO UPDATE SET hits=l.hits+1 RETURNING hits`, [token])
    return rows[0].hits <= 15
  }

  async withShopLock(fn) {
    // Lease lifetime exceeds the 45s function limit. Crashes release it on expiry.
    const owner = crypto.randomUUID()
    const {rows} = await this.db.query(`
      INSERT INTO lumi_checkout.leases AS l(shop,owner,expires)
      VALUES ($1,$2,now()+interval '90 seconds')
      ON CONFLICT (shop) DO UPDATE SET owner=excluded.owner, expires=excluded.expires
      WHERE l.expires <= now() RETURNING shop`,[this.shop,owner])
    if (!rows.length) throw new CheckoutError(409,'Another order is being processed. Please retry in a moment.','busy')
    this.owner = owner
    try { return await fn() }
    finally {
      this.owner = null
      // A missed unlock only delays another checkout. Never lose a confirmed receipt.
      await this.db.query('DELETE FROM lumi_checkout.leases WHERE shop=$1 AND owner=$2',[this.shop,owner]).catch(()=>{})
    }
  }

  async recordStatus(ref,id,status,when) {
    await this.db.query(`
      UPDATE lumi_checkout.receipts
      SET entry=entry || jsonb_build_object('status',$4::int,'statusAt',$5::bigint)
      WHERE shop=$1 AND ref=$2 AND entry->>'id'=$3
        AND COALESCE((entry->>'statusAt')::bigint,0)<$5::bigint`,
      [this.shop,'order:'+ref,id,status,when])
  }

  async get(key) {
    const {rows} = await this.db.query('SELECT entry FROM lumi_checkout.receipts WHERE shop=$1 AND ref=$2',[this.shop,key])
    return rows[0]?.entry
  }

  async put(key,entry,customer) {
    if (key !== 'order:'+entry.ref || !entry.fingerprint) throw Error('Invalid receipt')
    if (this.saveOrders && !entry.id) {
      if (!customer || !this.owner || entry.preview !== false) throw Error('Missing confirmed order details')
      const {rows}=await this.db.query(
        'SELECT lumi_checkout.save_magic_order($1,$2,$3,$4) AS saved',
        [this.shop,this.owner,JSON.stringify(entry),JSON.stringify(customer)])
      if (rows[0]?.saved !== true)
        throw new CheckoutError(409,'Please check order '+entry.ref+' before ordering again.','pending')
      return
    }
    const params = [this.shop,key,JSON.stringify(entry)]
    const result = entry.id
      ? await this.db.query(`
        UPDATE lumi_checkout.receipts SET entry=$3::jsonb
        WHERE shop=$1 AND ref=$2 AND entry->>'fingerprint'=($3::jsonb)->>'fingerprint'
          AND (entry->>'id' IS NULL OR entry->>'id'=($3::jsonb)->>'id') RETURNING ref`,params)
      : await this.db.query(`
        INSERT INTO lumi_checkout.receipts(shop,ref,entry)
        SELECT $1,$2,$3::jsonb FROM lumi_checkout.leases
        WHERE shop=$1 AND owner=$4 AND expires > now()+interval '15 seconds'
        ON CONFLICT DO NOTHING RETURNING ref`,[...params,this.owner])
    if (!result.rows.length)
      throw new CheckoutError(409,'Please check order '+entry.ref+' before ordering again.','pending')
  }
}
