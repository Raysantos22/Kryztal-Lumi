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
    await expect(page.getByText(/Preview only · Sample checkout/).first()).toBeVisible()
    if (sample) {
      await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content',/noindex/)
      await expect(page.locator('script[type="application/ld+json"]')).toHaveCount(0)
    }
    await checkLayout(page, device + '-home')
    const photos = page.getByRole('group', {name: 'Choose a photo'}).getByRole('button')
    await expect(photos).toHaveText(['Front', 'Open', 'In hand', 'Balm detail'])
    const catalog = !sample && page.waitForResponse(origin + '/api/catalog')
    await page.goto(origin + oldPath+'?source=test')
    if (!sample) assert.equal((await (await catalog).json()).preview, true, 'Checkout requires the local simulator')
    await expect(page).toHaveURL(origin + '/product/magic-blush?source=test')
    await expect(page.getByTestId('availability')).toHaveText('In stock')
    const price = page.getByTestId('product-price')
    await expect(price).toContainText(formatMoney(419))
    await checkLayout(page, device + '-product')
    await expect(photos).toHaveCount(4)
    await photos.nth(2).click()
    const photo = page.getByTestId('product-main-image')
    await expect(photo).toHaveAttribute('src', /magic-blush-hand-/)
    await photo.click()
    const dialog = page.getByRole('dialog', {name: 'Magic Blush photos'})
    await expect(dialog).toContainText('Photo 3 of 4')
    await dialog.getByRole('button', {name: 'Next photo'}).click()
    await expect(dialog).toContainText('Photo 4 of 4')
    await page.keyboard.press('Escape')
    await expect(photo).toHaveAttribute('src', /magic-blush-balm-/)
    await photos.first().click()
    await expect(photo).toHaveAttribute('src', /magic-blush-front-/)

    const increase = page.getByRole('button', {name: 'Increase quantity', exact: true})
    await increase.click()
    await expect(increase).toBeDisabled()
    await expect(price).toContainText(formatMoney(838))
    await page.locator('button[aria-controls="order-panel"]').click()
    const form = page.getByTestId('order-form')
    await expect(form.getByTestId('order-total')).toHaveText(formatMoney(838))
    if (qty === 1) await form.getByRole('button', {name: /^1 piece/}).click()
    const total = qty === 1 ? 419 : 838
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
    await expect(page.getByText('Lip balm × ' + qty, {exact: true})).toBeVisible()
    await expect(page.getByText('Order total', {exact: true}).locator('..')).toContainText(formatMoney(total))
    await checkLayout(page, device + '-receipt')

    await page.goto(origin + '/track?order=' + receipt.order_no)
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
  await checkout(browser, 'desktop', {width: 1440, height: 900}, 2, '/products/kryztal-lumi-magic-blush-lip-balm')
  await checkout(browser, 'mobile', {width: 375, height: 812}, 1, '/product/crystal-blush')
} finally {
  await browser.close()
}
