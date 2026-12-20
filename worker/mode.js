// An unconfigured deployment never falls back to accepting simulated orders.
export function checkoutMode(url,env,selected) {
  if (['127.0.0.1','localhost','[::1]'].includes(url.hostname) && env.MODE === 'simulation') return 'simulation'
  if (env.MODE === 'live' && url.protocol === 'https:' &&
    ['kryztallumi.store','www.kryztallumi.store'].includes(url.hostname) &&
    /^[a-f0-9]{64}$/.test(env.LUMI_POS_TOKEN) && env.LUMI_POS_URL &&
    selected.shop === '1022143038' && selected.warehouse && selected.variation && selected.glossVariation && selected.variation !== selected.glossVariation) return 'live'
  return 'closed'
}
