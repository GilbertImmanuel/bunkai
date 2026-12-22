import { expect, test } from '@playwright/test'

test('serves prerendered HTML with inline styles and hydrates cleanly', async ({
  browser,
  page,
}) => {
  const requests: string[] = []
  const errors: string[] = []
  page.on('request', (request) => requests.push(request.url()))
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text())
  })

  const response = await page.request.get('/')
  const html = await response.text()
  expect(html).toContain('<div id="app"><!--')
  expect(html).toMatch(/<style>[\s\S]*@font-face[\s\S]*<\/style>/)
  expect(html).not.toMatch(/<link[^>]+rel=["']stylesheet["']/i)
  expect(await (await page.request.get('/preview.html')).text()).toBe(html)

  const noJs = await browser.newContext({ javaScriptEnabled: false })
  const staticPage = await noJs.newPage()
  await staticPage.goto('/')
  await expect(staticPage.getByTestId('preview-reading')).toBeVisible()
  await expect(staticPage.locator('[data-chunk]')).toHaveCount(3)
  await expect(staticPage.locator('.reading-paper')).toContainText('Recorded breakdown')
  await noJs.close()

  await page.goto('/')
  await expect(page.getByTestId('preview-reading')).toBeVisible()
  await expect(page.locator('.samples')).toHaveAttribute('data-ready', 'false')
  await expect(page.locator('.aside')).toHaveAttribute('data-ready', 'false')
  expect(requests.filter((url) => /\/run-(?:0[2-9]|10)-/.test(url))).toEqual([])
  await page.evaluate(() => document.fonts.ready)
  await expect
    .poll(() => requests.some((url) => /shippori-mincho-preview-.*\.woff2/.test(url)))
    .toBe(true)
  const sentenceFont = await page
    .locator('p.sentence')
    .evaluate((element) => getComputedStyle(element).fontFamily)
  expect(sentenceFont).toContain('Shippori Mincho')

  await page.getByRole('button', { name: 'Switch to dark theme', exact: true }).click()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  expect(errors).toEqual([])
})

test('lazy-loads runs, settles on the last selection, and canonicalizes URLs', async ({ page }) => {
  const requests: string[] = []
  const errors: string[] = []
  page.on('request', (request) => requests.push(request.url()))
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text())
  })

  await page.goto('/')
  await expect(page.getByTestId('preview-reading')).toBeVisible()
  await expect(page.locator('[data-chunk]')).toHaveCount(3)
  expect(requests.filter((url) => /\/run-(?:0[2-9]|10)-/.test(url))).toEqual([])

  await page.locator('.sample-item').nth(1).click()
  await page.locator('.sample-item').nth(9).click()
  await expect(page).toHaveURL(/\?s=run-10$/)
  await page.getByTestId('preview-tab-receipt').click()
  await expect(page.locator('.receipt-id')).toHaveText('run-10')
  expect(requests.some((url) => /\/run-10-/.test(url))).toBe(true)

  await page.locator('.sample-item').nth(2).click()
  await page.locator('.sample-item').nth(6).click()
  await expect(page).toHaveURL(/\?s=run-07$/)
  await page.goBack()
  await expect(page).toHaveURL(/\?s=run-03$/)
  await expect(page.locator('.receipt-id')).toHaveText('run-03')

  await page.goto('/?s=does-not-exist')
  await expect(page).toHaveURL(/\?s=run-01$/)
  await expect(page.getByTestId('preview-reading')).toBeVisible()

  await page.goto('/?s=run-03')
  await expect(page.getByTestId('preview-reading')).toBeVisible()
  await expect(page.locator('.sample-item.is-active')).toContainText('4 chunks')
  await page.getByTestId('preview-tab-receipt').click()
  await expect(page.locator('.receipt-id')).toHaveText('run-03')
  expect(errors).toEqual([])
})

test('keeps the current run usable when a lazy run chunk fails', async ({ page }) => {
  const pageErrors: string[] = []
  page.on('pageerror', (error) => pageErrors.push(error.message))
  await page.route(/\/run-04-.*\.js$/, (route) => route.abort())

  await page.goto('/')
  await expect(page.getByTestId('preview-reading')).toBeVisible()
  const before = await page.locator('.reading-paper').innerText()

  await page.locator('.sample-item').nth(3).click()
  await expect(page).toHaveURL(/\?s=run-01$/)
  await expect(page.locator('.sample-item.is-active .sample-index')).toHaveText('01')
  expect(await page.locator('.reading-paper').innerText()).toBe(before)

  await page.locator('.sample-item').nth(4).click()
  await expect(page).toHaveURL(/\?s=run-05$/)
  await page.getByTestId('preview-tab-receipt').click()
  await expect(page.locator('.receipt-id')).toHaveText('run-05')
  expect(pageErrors).toEqual([])
})

test('keeps tablet panels usable, skips closed panel layout, and supports dark theme', async ({
  page,
}) => {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text())
  })
  await page.setViewportSize({ width: 768, height: 900 })
  await page.goto('/')
  await expect(page.getByTestId('preview-reading')).toBeVisible()

  await expect(page.locator('.samples')).toHaveAttribute('data-ready', 'false')
  await expect(page.locator('.aside')).toHaveAttribute('data-ready', 'false')
  await expect(page.locator('.samples')).toHaveCSS('content-visibility', 'hidden')
  await expect(page.locator('.aside')).toHaveCSS('content-visibility', 'hidden')

  await page.getByRole('button', { name: 'Toggle samples', exact: true }).click()
  await expect(page.locator('.samples')).toHaveAttribute('data-open', 'true')
  await expect(page.locator('.samples')).toHaveAttribute('data-ready', 'true')
  await expect(page.locator('.samples')).toHaveCSS('content-visibility', 'visible')
  await page.keyboard.press('Escape')
  await expect(page.locator('.samples')).toHaveAttribute('data-open', 'false')

  await page.getByRole('button', { name: 'Toggle details', exact: true }).click()
  await expect(page.locator('.aside')).toHaveAttribute('data-open', 'true')
  await expect(page.locator('.aside')).toHaveAttribute('data-ready', 'true')
  await expect(page.locator('.chunk-head')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.locator('.aside')).toHaveAttribute('data-open', 'false')

  await page.getByRole('button', { name: 'Switch to dark theme', exact: true }).click()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1),
  ).toBe(false)
  expect(errors).toEqual([])
})
