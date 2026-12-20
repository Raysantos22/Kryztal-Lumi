// Shared display and server pricing. The client only sends the selected quantity.
export const REGULAR = 899
export const SINGLE = 549
export const PAIR = 1000
export const MAX_QTY = 2
export const totalFor = qty => qty === 2 ? PAIR : qty === 1 ? SINGLE : 0
export const mobileNumber = raw => {
  if (typeof raw !== 'string' || !/^\+?[\d ()-]{10,24}$/.test(raw.trim())) return null
  const digits = raw.replace(/\D/g, '').replace(/^63/, '0')
  return /^09\d{9}$/.test(digits) ? digits : null
}
