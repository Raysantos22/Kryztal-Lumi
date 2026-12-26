// Run against the local simulator with node scripts/smoke.mjs [--screenshots].
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { chromium, expect } from '@playwright/test'
import { formatMoney } from '../src/lib/format.js'

const sample = process.argv.includes('--sample')
const origin = 'http://127.0.0.1:8791'
const phone = '09000000000'
const executablePath = [
  chromium.executablePath(),
  ...[process.env.ProgramFiles, process.env['ProgramFiles(x86)'], process.env.LOCALAPPDATA]
    .filter(Boolean).flatMap(root => [
      join(root, 'Google/Chrome/Application/chrome.exe'),
      join(root, 'Microsoft/Edge/Application/msedge.exe'),
    ]),
].find(path => existsSync(path))

async function checkLayout(page, name) {
  const overflow = await page.evaluate(async () => {
    await document.fonts.ready
    return document.documentElement.scrollWidth - document.documentElement.clientWidth
  })
  if (process.argv.includes('--screenshots')) {
    await page.screenshot({path: 'output/smoke-' + name + '.png', fullPage: true, animations: 'disabled'})
  }
  assert.equal(overflow, 0, name + ' has horizontal overflow of ' + overflow + 'px')
}

async function checkCouriers(container) {
  await expect(container.getByRole('heading', {name: 'Which courier will deliver my order?'})).toBeVisible()
  for (const [name, url] of [['J&T Express', 'https://www.jtexpress.ph/track-and-trace'], ['SPX Express', 'https://spx.ph/track']]) {
    const link = container.getByRole('link', {name, exact: true})
    await expect(link).toHaveAttribute('href', url)
    await expect(link).toHaveAttribute('target', '_blank')
    await expect(link).toHaveAttribute('rel', /noreferrer/)
  }
}

async function checkHome(page, mobile) {
  const button = name => page.getByRole('button', { name, exact: true })
  const cards = page.getByRole('region', { name: 'Shop products' }).getByRole('article')
  await expect(cards).toHaveCount(3)
  const [first, second, bundle] = await cards.evaluateAll(items => items.map(item => item.getBoundingClientRect().toJSON()))
  assert.equal(first.top, second.top)
  assert.ok(second.left >= first.right)
  assert.ok(mobile ? bundle.top >= first.bottom : bundle.top === first.top && bundle.left >= second.right)
  assert.ok([first, second, bundle].every(rect => rect.left >= 0 && rect.right <= page.viewportSize().width))
  assert.ok(bundle.bottom - first.top < page.viewportSize().height - 48)
  await expect(page.locator('#collection + #gloss + #shade')).toHaveCount(1)
  await expect(page.locator('#gloss a.lumi-pill')).toHaveAttribute('href', '/product/magic-lip-gloss')
  await expect(page.locator('#gloss')).toContainText(/sheer peach-rose in the tube.*glossy pink on your lips/i)
  await expect(page.locator('#shade a.lumi-pill')).toHaveAttribute('href', '/product/magic-blush')
  const offers = [
    ['Magic Blush', 419, '/product/magic-blush'],
    ['Magic Lip Gloss', 289, '/product/magic-lip-gloss'],
    ['Set 2 Bundle', 619, '/product/magic-lip-gloss?duo=1#order-form'],
  ]
  for (const [i, [name, price, href]] of offers.entries()) {
    const card = cards.nth(i)
    await expect(card.getByRole('heading')).toHaveText(name)
    await expect(card.locator('strong')).toHaveText(formatMoney(price))
    await expect(card.getByRole('link')).toHaveAttribute('href', href)
    await expect(card.getByRole('button', { name: 'Add ' + name + ' to bag' })).toBeEnabled()
  }
  await expect(cards.nth(0).locator('s')).toContainText(formatMoney(899))
  await expect(cards.nth(0).getByText('Free shipping', { exact: true })).toBeVisible()
  await expect(cards.nth(1).locator('s')).toContainText(formatMoney(499))
  await expect(cards.nth(1)).toContainText('Buy 2 · Free shipping')
  await expect(cards.nth(1).locator('p')).toHaveText('High-shine rosy pink finish')
  await expect(cards.nth(2)).toContainText('Save up to 48%')
  await expect(cards.nth(2)).toContainText(formatMoney(1188) + ' value')
  const footer = page.getByRole('contentinfo')
  await expect(footer.locator('.storefront-footer__benefits li')).toHaveText(['Guest checkout', 'Cash on delivery', 'Shipping'])
  await expect(footer.locator('form, input')).toHaveCount(0)
  await expect(page.locator('a[href="/track"]')).toHaveCount(0)
  await expect(page.locator('.lumi-shipping')).toHaveAttribute('href', '/shipping-returns')
  await checkCouriers(footer)
  const campaign = page.locator('.studio-campaign')
  const blush = campaign.getByRole('link', {name: /^Shop Magic Blush$/i})
  const holiday = campaign.getByRole('link', {name: /^Shop Christmas Glow/})
  const gloss = campaign.getByRole('link', {name: /^Shop Magic Lip Gloss/})
  const stack = campaign.getByRole('link', {name: /^Shop Magic Blush for/})
  const checkImage = async (image, filename) => {
    const source = await image.evaluate(async element => {
      await element.decode()
      return element.currentSrc
    })
    assert.ok(source.endsWith(filename), source)
  }
  const advance = async (key, link) => {
    await page.keyboard.press(key)
    await expect(link).toBeFocused()
    await expect(link).toBeVisible()
    await expect(campaign.locator('.studio-slide:not([inert])')).toHaveCount(1)
  }
  await expect(campaign.locator('.studio-slide')).toHaveCount(4)
  await expect(campaign.getByRole('button')).toHaveCount(0)
  await expect(holiday).toBeVisible()
  await expect(holiday).toHaveAttribute('href', '/product/magic-lip-gloss?duo=1#order-form')
  await expect(holiday.locator('img')).toHaveAttribute('fetchpriority', 'high')
  await checkImage(holiday.locator('img'), mobile ? 'christmas-charm-portrait.webp' : 'christmas-charm-wide.webp')
  // Reduced motion disables autoplay, so visit each banner using the keyboard.
  await holiday.focus()
  await advance('ArrowRight', blush)
  await expect(campaign.getByRole('heading', {name: 'Magic Blush'})).toBeVisible()
  await expect(blush).toHaveAttribute('href', '/product/magic-blush')
  await checkImage(campaign.locator('.studio-portrait img'), 'magic-blush-natural-grip.webp')
  await advance('ArrowRight', gloss)
  await expect(gloss).toHaveAttribute('href', '/product/magic-lip-gloss')
  await expect(gloss.locator('.studio-caption')).toContainText('glossy pink')
  await checkImage(gloss.locator('img'), 'gloss-roller-clean.webp')
  await expect(gloss.locator('svg image')).toHaveAttribute('href', '/images/logo-sm.webp')
  await expect(gloss.locator('svg use')).toHaveCount(4)
  await expect(gloss.locator('.studio-shop')).toHaveText('Shop lip gloss · ₱289 ₱499')
  await expect(gloss.locator('.studio-shop s')).toHaveText(formatMoney(499))
  await advance('ArrowRight', stack)
  await expect(stack).toHaveAttribute('href', '/product/magic-blush')
  await checkImage(stack.locator('img'), 'magic-blush-pink-stack.webp')
  await expect(stack.locator('.studio-shop')).toHaveText('Shop blush · ₱419 ₱899')
  await expect(stack.locator('.studio-shop s')).toHaveText(formatMoney(899))
  await advance('ArrowRight', holiday)
  for (const link of [stack, gloss, blush, holiday]) await advance('ArrowLeft', link)
  await expect(blush).toBeHidden()
  await expect(gloss).toBeHidden()
  await expect(stack).toBeHidden()
  if (mobile) {
    const { y, height } = await campaign.boundingBox()
    assert.equal(Math.round(y + height), page.viewportSize().height, 'Phone hero should fill the first screen')
    await expect(holiday).toBeInViewport({ratio: 1})
    await button('Open menu').click()
    await expect(page.getByRole('dialog').getByText('Shop All')).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(button('Open menu')).toBeFocused()
  }
  await button('Search products').click()
  const search = page.getByRole('searchbox')
  await search.fill('duo')
  await search.press('Enter')
  await expect(cards.nth(2)).toHaveAttribute('id', 'duo')
  await expect(cards.nth(2)).toBeInViewport({ ratio: 1 })
  await button('Add Set 2 Bundle to bag').click()
  await expect(page.getByTestId('bag-line')).toHaveCount(2)
  await expect(page.getByTestId('bag-subtotal')).toHaveText(formatMoney(619))
  for (const product of ['magic blush', 'magic lip gloss']) {
    const plus = button('Increase quantity of ' + product)
    await plus.click()
    await plus.click()
    await expect(plus).toBeDisabled()
  }
  await expect(page.getByTestId('bag-subtotal')).toHaveText(formatMoney(1857))
  await expect(page.getByRole('dialog')).toContainText('Duo discount × 3')
  await button('Remove Magic Lip Gloss').click()
  await expect(page.getByTestId('bag-subtotal')).toHaveText(formatMoney(1257))
  await button('Decrease quantity of magic blush').click()
  await button('Decrease quantity of magic blush').click()
  await expect(page.getByTestId('bag-subtotal')).toHaveText(formatMoney(419))
  await button('Remove Magic Blush').click()
  await expect(page.getByRole('dialog')).toContainText('Your bag is empty')
  await button('Close bag').click()
  const shade = page.locator('#shade')
  await shade.scrollIntoViewIfNeeded()
  await checkImage(shade.locator('img'), 'magic-blush-swatch-gray.webp')
  await expect(shade.locator('a.lumi-story-photo')).toHaveAttribute('href', '/product/magic-blush')
  await expect(shade.locator('.lumi-kicker')).toHaveText('Yellow to pink')
  await expect(shade).toContainText(/pale yellow.*rosy pink/i)
  await expect(shade).toContainText('natural pH')
  await expect(shade).toContainText('cheeks')
  await expect(shade.getByRole('group', {name: 'Choose product media'})).toHaveCount(0)
}

async function checkGallery(page, mobile, {name, slug, clip, labels, thirdAlt, lastSlide}) {
  const imageUrl = slide => `/images/magic/${slug}-${slide}-1536.webp`
  const count = labels.length
  const howTo = labels.indexOf('How to')
  const row = page.getByRole('group', {name: 'Choose product media'})
  const thumbs = row.getByRole('button')
  const strip = page.getByTestId('gallery-strip')
  const photo = strip.getByTestId('product-main-image')
  const play = strip.getByRole('button', {name: 'Play video'})
  const video = strip.locator('video')
  await expect(thumbs).toHaveText(labels)
  await expect(strip.locator(':scope > *')).toHaveCount(count)
  await expect(photo).toHaveAttribute('src', imageUrl('product'))
  await expect(page.locator('meta[property="og:image"]')).toHaveAttribute('content', new RegExp(slug + '-product-1536\\.webp$'))
  const fits = () => row.evaluate(el => el.scrollWidth <= el.clientWidth &&
    [...el.children].every(button => button.offsetWidth >= 44 && button.offsetHeight >= 44))
  assert.ok(await fits(), `All ${count} media buttons should fit with full tap targets`)
  if (mobile) {
    const viewport = page.viewportSize()
    await page.setViewportSize({...viewport, width: 320})
    await expect.poll(fits, { message: 'Media buttons should fit on a 320px phone' }).toBe(true)
    await page.setViewportSize(viewport)
  }

  // Keyboard selection should expose a paused, inline video without starting playback.
  await thumbs.first().focus()
  await page.keyboard.press('ArrowRight')
  await expect(thumbs.nth(1)).toBeFocused()
  await expect(thumbs.nth(1)).toHaveAttribute('aria-current', 'true')
  await expect(play).toBeVisible()
  await expect(photo).toHaveCount(0)
  await expect(video).toHaveAttribute('src', '/images/magic/' + clip)
  await expect(video).toHaveAttribute('poster', imageUrl('poster'))
  await expect(video).toHaveJSProperty('playsInline', true)
  await expect(video).toHaveJSProperty('muted', true)
  await expect(video).toHaveJSProperty('autoplay', false)
  await expect(video).toHaveJSProperty('paused', true)
  await page.keyboard.press('ArrowRight')
  await expect(thumbs.nth(2)).toBeFocused()
  await expect(photo).toHaveAttribute('src', imageUrl(howTo === 2 ? 'how-to' : 'shade'))
  await expect(photo).toHaveAttribute('alt', thirdAlt)

  // Browse from a zoomed photo to the video and return focus to its inline control.
  const dialog = page.getByRole('dialog', {name: name + ' photos and video'})
  await photo.click()
  await expect(dialog).toContainText(`Photo 3 of ${count}`)
  await dialog.getByRole('button', {name: 'Zoom in'}).click()
  await expect(dialog.getByRole('button', {name: 'Zoom out'})).toBeVisible()
  await page.keyboard.press('ArrowLeft')
  await expect(dialog).toContainText(`Video 2 of ${count}`)
  await expect(dialog.getByRole('button', {name: 'Play video'})).toBeVisible()
  await expect(dialog.getByRole('button', {name: /Zoom/})).toHaveCount(0)
  await page.keyboard.press('Escape')
  await expect(play).toBeFocused()
  await expect(thumbs.nth(1)).toHaveAttribute('aria-current', 'true')

  await thumbs.nth(howTo).click()
  await expect(photo).toHaveAttribute('src', imageUrl('how-to'))
  await photo.click()
  await expect(dialog).toContainText(`Photo ${howTo + 1} of ${count}`)
  await dialog.getByRole('button', {name: 'Next item'}).click()
  await expect(dialog).toContainText(`Photo ${count - 1} of ${count}`)
  await expect(dialog.locator('img')).toHaveAttribute('src', imageUrl('details'))
  await page.keyboard.press('ArrowRight')
  await expect(dialog).toContainText(`Photo ${count} of ${count}`)
  await expect(dialog.locator('img')).toHaveAttribute('src', imageUrl(lastSlide))
  await page.keyboard.press('ArrowRight')
  await expect(dialog).toContainText(`Photo 1 of ${count}`)
  await page.keyboard.press('Escape')
  await expect(photo).toHaveAttribute('src', imageUrl('product'))
  await expect(thumbs.first()).toHaveAttribute('aria-current', 'true')
}

async function checkGloss(page, device) {
  await page.locator('#gloss a.lumi-pill').click()
  await expect(page).toHaveURL(origin + '/product/magic-lip-gloss')
  await expect(page.getByRole('heading', {name: 'Magic Lip Gloss', exact: true})).toBeVisible()
  await expect(page.getByText('High-shine pink lip gloss', {exact: true})).toBeVisible()
  await expect(page.locator('main')).toContainText(/sheer peach-rose in the tube.*glossy pink finish/i)
  await expect(page.locator('main')).not.toContainText(/clear (?:lip )?gloss|\bpH\b|\bcheeks?\b/i)
  await expect(page.getByText(/clear rollerball over your lips.*second coat/i)).toBeVisible()
  await expect(page.locator('main dd')).toContainText(['Sheer peach-rose', 'Glossy pink', 'Clear rollerball', 'Clip-on flower charm'])
  await checkLayout(page, device + '-gloss')
  await checkGallery(page, device === 'mobile', {
    name: 'Magic Lip Gloss', slug: 'magic-lip-gloss', clip: 'magic-lip-gloss.mp4',
    labels: ['Product', 'Video', 'How to', 'Details', 'Style'],
    thirdAlt: /model.*clear rollerball.*second coat/i, lastSlide: 'style',
  })

  // The regular-value comparison and the discount on current prices are different.
  const glossPrice = page.getByTestId('product-price')
  await expect(glossPrice.locator('s')).toHaveText(formatMoney(499))
  await expect(glossPrice).toContainText(formatMoney(289))
  await expect(glossPrice).toContainText('Save ' + formatMoney(210))
  await expect(glossPrice).not.toContainText('on delivery')
  await expect(glossPrice).not.toContainText(formatMoney(80))
  await expect(glossPrice.getByText('Buy 2 · Free shipping', {exact: true})).toBeVisible()
  await page.getByRole('button', {name: '2 for ' + formatMoney(578)}).click()
  await expect(glossPrice).toContainText('Free shipping · ' + formatMoney(578) + ' on delivery')
  await expect(glossPrice).not.toContainText('Buy 2')
  await page.getByRole('button', {name: '3 for ' + formatMoney(867)}).click()
  await expect(page.getByRole('button', {name: 'Increase quantity'})).toBeDisabled()
  await expect(glossPrice).toContainText(formatMoney(867))
  await expect(glossPrice.locator('s')).toHaveText(formatMoney(1497))
  const duo = page.getByRole('button', {name: /^Duo\b/})
  await expect(duo).toContainText('Save up to 48%')
  await expect(duo).toContainText('Regular value ' + formatMoney(1188))
  await expect(duo).toContainText('Free shipping')
  await duo.click()
  await expect(page.getByTestId('product-price')).toContainText('Save ' + formatMoney(89) + ' vs. buying separately')
  await page.locator('button[aria-controls="order-panel"]').click()
  const form = page.getByTestId('order-form')
  await expect(form.getByRole('button', {name: /^Duo\b/})).toHaveAttribute('aria-pressed', 'true')
  await expect(form).toContainText('−' + formatMoney(89))
  await expect(form.getByTestId('order-total')).toHaveText(formatMoney(619))
  await form.getByRole('button', {name: /^3 pieces/}).click()
  await expect(form.getByTestId('order-total')).toHaveText(formatMoney(867))
  await expect(form.getByRole('button', {name: /^3 pieces/})).toHaveAttribute('aria-pressed', 'true')
}

async function checkout(browser, device, viewport, qty, oldPath) {
  const mobile = device === 'mobile'
  const context = await browser.newContext({
    viewport, isMobile: mobile, hasTouch: mobile, reducedMotion: 'reduce', serviceWorkers: 'block',
  })
  const errors = []
  let submissions = 0, apiCalls = 0
  try {
    await context.route('**/*', route => {
      const request = route.request()
      const url = new URL(request.url())
      if (url.origin !== origin) return route.abort()
      if (url.pathname.startsWith('/api/')) apiCalls++
      if (request.method() === 'POST' && url.pathname === '/api/orders') submissions++
      return route.continue()
    })
    const page = await context.newPage()
    page.setDefaultTimeout(10000)
    page.on('pageerror', error => errors.push(error.message))
    await page.goto(origin + '/')
    const announcement = page.getByTestId('announcement')
    await expect(announcement).toContainText(/free shipping (on orders )?₱419\+/i, { useInnerText: true })
    await expect(announcement).toContainText(/cash on delivery \(cod\)/i, { useInnerText: true })
    assert.ok(await announcement.evaluate(el => el.firstElementChild.offsetTop === el.lastElementChild.offsetTop))
    await expect(page.locator('.lumi-promo')).toHaveCount(0)
    await expect(page.getByText(/Preview only · Sample checkout/)).toHaveCount(0)
    if (sample) {
      await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content',/noindex/)
      await expect(page.locator('script[type="application/ld+json"]')).toHaveCount(0)
    }
    await checkLayout(page, device + '-home')
    await checkHome(page, mobile)
    await checkGloss(page, device)
    await page.goto(origin + '/')
    await page.locator('.storefront-footer__benefits a svg').click()
    await expect(page).toHaveURL(origin + '/shipping-returns')
    await checkCouriers(page.getByRole('main'))
    await expect(page.locator('a[href="/track"]')).toHaveCount(0)
    await checkLayout(page, device + '-couriers')
    const catalog = !sample && page.waitForResponse(origin + '/api/catalog')
    await page.goto(origin + oldPath+'?source=test')
    if (!sample) assert.equal((await (await catalog).json()).preview, true, 'Checkout requires the local simulator')
    await expect(page).toHaveURL(origin + '/product/magic-blush?source=test')
    await expect(page.getByText(/Preview only · Sample checkout/)).toBeVisible()
    await expect(page.getByTestId('availability')).toHaveText('In stock')
    const price = page.getByTestId('product-price')
    await expect(price).toContainText(formatMoney(419))
    await checkLayout(page, device + '-product')
    const subtitle = 'pH-adapting cheek blush with SPF 30'
    await expect(page.getByText(subtitle, {exact: true})).toBeVisible()
    await expect(page.locator('main dd')).toContainText(['Yellow to pink'])
    await expect(page.locator('main')).not.toContainText(/goes on clear|clear (?:at first|to (?:rosy )?pink)/i)
    for (const tag of ['meta[name="description"]', 'meta[property="og:description"]']) {
      await expect(page.locator(tag)).toHaveAttribute('content', /^pH-adapting cheek blush with SPF 30/)
    }
    await expect(page.getByRole('heading', {name: 'SPF 30'})).toHaveCount(1)
    await expect(page.locator('main')).not.toContainText(/SPF 15|lip balm/i)
    await checkGallery(page, mobile, {
      name: 'Magic Blush', slug: 'magic-blush', clip: 'magic-blush-cheeks.mp4',
      labels: ['Product', 'Video', 'Shade', 'How to', 'Details', 'Formula'],
      thirdAlt: /pale yellow.*rosy pink/i, lastSlide: 'formula',
    })

    const increase = page.getByRole('button', {name: 'Increase quantity', exact: true})
    await increase.click()
    await expect(price).toContainText(formatMoney(838))
    await increase.click()
    await expect(increase).toBeDisabled()
    await expect(price).toContainText(formatMoney(1257))
    await page.locator('button[aria-controls="order-panel"]').click()
    const form = page.getByTestId('order-form')
    await expect(form.getByTestId('order-total')).toHaveText(formatMoney(1257))
    await form.getByRole('button', {name: /^2 pieces/}).click()
    await expect(form.getByTestId('order-total')).toHaveText(formatMoney(838))
    await form.getByRole('button', {name: new RegExp('^' + qty + ' piece')}).click()
    const total = qty * 419
    await expect(form.getByTestId('order-total')).toHaveText(formatMoney(total))
    if (sample) {
      await expect(form.getByLabel('Full name')).toHaveValue('Sample Customer')
      await expect(form.getByLabel('Mobile number')).not.toBeEditable()
    } else {
      await form.getByLabel('Full name').fill('TEST ONLY DO NOT SHIP')
    await form.getByLabel('Mobile number').fill(phone)
    await form.getByLabel('Delivery address').fill('123 Sample Street')
    await form.getByLabel('Province').selectOption({label: 'Metro Manila'})
    await form.getByLabel('City / Municipality').selectOption({label: 'Quezon City'})
    await form.getByLabel('Barangay').selectOption({label: 'Bagumbayan'})
    }
    await checkLayout(page, device + '-checkout')

    // Only the simulator exposes this button. A live order button must never match.
    let receipt
    if (sample) {
      await form.getByRole('button', {name: /^Place test order/}).click()
      await expect(page.getByTestId('placed-order-no')).toHaveText(/^KL-DEMO-[A-F0-9]{8}$/)
      receipt={order_no:await page.getByTestId('placed-order-no').innerText()}
    } else {
    const [response] = await Promise.all([
      page.waitForResponse(origin + '/api/orders'),
      form.getByRole('button', {name: /^Place test order/}).click(),
    ])
    assert.equal(response.status(), 201)
    receipt = await response.json()
    assert.equal(receipt.preview, true)
    assert.equal(receipt.quantity, qty)
    assert.equal(receipt.total, total)
    assert.match(receipt.order_no, /^KL-[A-F0-9]{16}$/)
    }
    await expect(page).toHaveURL(origin + '/order/' + receipt.order_no)
    await expect(page.getByRole('heading', {name: 'Test order complete'})).toBeVisible()
    await expect(page.getByTestId('placed-order-no')).toHaveText(receipt.order_no)
    await expect(page.getByText('Cheek blush × ' + qty, {exact: true})).toBeVisible()
    await expect(page.getByText('Order total', {exact: true}).locator('..')).toContainText(formatMoney(total))
    await checkLayout(page, device + '-receipt')

    await page.getByTestId('placed-order-no').click()
    await expect(page).toHaveURL(origin + '/track?order=' + receipt.order_no)
    await expect(page.getByLabel('Order number')).toHaveValue(receipt.order_no)
    if (!sample) await page.getByLabel('Mobile number').fill(phone)
    await page.getByRole('button', {name: 'Find order'}).click()
    await expect(page.getByRole('heading', {name: receipt.order_no})).toBeVisible()
    await checkLayout(page, device + '-tracking')
    assert.equal(submissions, sample ? 0 : 1)
    if(sample) assert.equal(apiCalls,0)
    assert.deepEqual(errors, [])
    console.log(device, 'passed', qty, 'item(s)', formatMoney(total), 'simulated checkout and tracking')
  } finally {
    await context.close()
  }
}

const browser = await chromium.launch({executablePath, headless: true})
try {
  await checkout(browser, 'desktop', {width: 1440, height: 900}, 3, '/products/kryztal-lumi-magic-blush-lip-balm')
  await checkout(browser, 'mobile', {width: 375, height: 812}, 1, '/product/crystal-blush')
} finally {
  await browser.close()
}
