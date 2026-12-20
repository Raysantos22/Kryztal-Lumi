// Local only. Deliberately small address sample, no real customers or network calls.
const areas = {
  provinces: [['00','Metro Manila'],['01','Cebu']],
  'districts:00': [['01','Quezon City'],['02','Makati']],
  'districts:01': [['03','Cebu City']],
  'communes:00:01': [['001','Bagumbayan'],['002','Batasan Hills']],
  'communes:00:02': [['003','Bel-Air']],
  'communes:01:03': [['004','Lahug']],
}
export class Simulation {
  constructor(storage) { this.storage = storage }
  async locations(level,p,d) {
    return (areas[[level,p,d].filter(Boolean).join(':')] || []).map(([id,name])=>({id,name}))
  }
  async catalog() {
    return {stock: (await this.storage.get('test-stock')) ?? 50, glossStock:(await this.storage.get('test-gloss-stock')) ?? 20, scale:1, unit:419, glossUnit:289}
  }
  async create({ref,blush,gloss,total,customer,catalog}) {
    const result = {id:ref, status:0, cod:total}
    await this.storage.put({'test-stock': catalog.stock - blush, 'test-gloss-stock': catalog.glossStock - gloss, ['test:' + ref]: {...result,phone:customer.phone}})
    return result
  }
  async lookup(id) { return this.storage.get('test:' + id) }
}
