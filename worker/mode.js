// An unconfigured deployment never falls back to accepting simulated orders.
export function checkoutMode(url,env,selected) {
  if (['127.0.0.1','localhost','[::1]'].includes(url.hostname) && env.MODE === 'simulation') return 'simulation'
  if (env.MODE === 'live' && url.protocol === 'https:' &&
    ['kryztallumi.store','www.kryztallumi.store'].includes(url.hostname) &&
    env.PANCAKE_API_KEY?.trim() && !env.PANCAKE_API_KEY.trim().startsWith('pos_user_') &&
    selected.shop === '1022143038' && selected.warehouse && selected.variation) return 'live'
  return 'closed'
}
