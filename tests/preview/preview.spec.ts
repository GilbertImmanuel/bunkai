import { expect, test } from '@playwright/test'

const FORBIDDEN_HOST =
  /openrouter\.ai|api\.openai\.com|api\.anthropic\.com|api\.tatoeba\.org|opencode\.ai/

function trackRequests(page: import('@playwright/test').Page): string[] {
  const requests: string[] = []
  page.on('request', (request) => requests.push(request.url()))
  return requests
}

test('loads the recorded workspace, switches runs, and toggles raw output', async ({ page }) => {
  const requests = trackRequests(page)
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text())
  })

  await page.goto('/')
  await expect(page.getByTestId('preview-reading')).toBeVisible()
  await expect(page.locator('.sample-item')).toHaveCount(10)
  await expect(page).toHaveURL(/\?s=run-01$/)
  await expect(page.locator('input[type="password"]')).toHaveCount(0)
  await expect(page.locator('link[rel="manifest"]')).toHaveCount(0)
  expect(
    await page.evaluate(async () => (await navigator.serviceWorker.getRegistrations()).length),
  ).toBe(0)
  const healthResponse = await page.request.get('/opencode/healthz')
  const health = {
    status: healthResponse.status(),
    contentType: healthResponse.headers()['content-type'] ?? '',
    bridge: healthResponse.headers()['x-bunkai-bridge'],
    text: await healthResponse.text(),
  }
  expect(health.text).not.toContain('clientVersion')
  expect(health.contentType).not.toContain('application/json')
  expect(health.bridge).toBeUndefined()
  const chatResponse = await page.request.post('/opencode/go/v1/chat/completions', {
    headers: { 'content-type': 'application/json' },
    data: '{}',
  })
  expect(chatResponse.status()).toBe(404)
  expect(chatResponse.headers()['x-bunkai-bridge']).toBeUndefined()

  await page.locator('.sample-item').nth(2).click()
  await expect(page).toHaveURL(/\?s=run-03$/)
  await expect(page.locator('.sample-item.is-active')).toContainText('4 chunks')

  await page.getByTestId('preview-tab-receipt').click()
  const receipt = page.locator('.receipt-body')
  await expect(receipt).toContainText('opencode')
  await expect(receipt).toContainText('deepseek-v4.1-flash')
  await expect(receipt).toContainText('passed')
  await expect(receipt).toContainText('none')

  await page.getByTestId('preview-output-raw').click()
  const raw = page.getByTestId('preview-raw-output')
  await expect(raw).toBeVisible()
  await expect(raw).toContainText('"chunks"')
  await expect(page.getByTestId('preview-rendered-output')).toHaveCount(0)

  await page.getByTestId('preview-output-rendered').click()
  await expect(page.getByTestId('preview-rendered-output')).toBeVisible()
  await expect(page.getByTestId('preview-raw-output')).toHaveCount(0)

  await page.getByTestId('preview-tab-breakdown').click()
  await expect(page.locator('.chunk-head')).toBeVisible()
  const before = await page.locator('.pager span').innerText()
  await page.getByRole('button', { name: 'Next chunk' }).click()
  await expect(page.locator('.pager span')).not.toHaveText(before)

  expect(requests.filter((url) => FORBIDDEN_HOST.test(url))).toEqual([])
  expect(errors).toEqual([])
})

test('deep links open the requested run', async ({ page }) => {
  await page.goto('/?s=run-03')
  await expect(page.getByTestId('preview-reading')).toBeVisible()
  await expect(page.locator('.sample-item.is-active')).toContainText('4 chunks')
  await expect(page.locator('.chunk-head')).toContainText('Chunk 01')

  await page.goto('/?s=run-07')
  await expect(page.getByTestId('preview-reading')).toBeVisible()
  await expect(page.locator('.sample-item.is-active')).toContainText('4 chunks')
})

test('fresh incognito context leaves no app storage or service worker', async ({ browser }) => {
  const context = await browser.newContext({ baseURL: 'http://localhost:4175' })
  const page = await context.newPage()
  const requests = trackRequests(page)

  await page.goto('/')
  await expect(page.getByTestId('preview-reading')).toBeVisible()
  await page.locator('.sample-item').nth(1).click()
  await page.getByTestId('preview-tab-receipt').click()
  await page.getByTestId('preview-output-raw').click()
  await expect(page.getByTestId('preview-raw-output')).toBeVisible()

  const storage = await page.evaluate(async () => ({
    local: localStorage.length,
    session: sessionStorage.length,
    databases: typeof indexedDB.databases === 'function' ? (await indexedDB.databases()).length : 0,
    serviceWorkers: (await navigator.serviceWorker.getRegistrations()).length,
    manifest: Boolean(document.querySelector('link[rel="manifest"]')),
  }))

  expect(storage).toEqual({
    local: 0,
    session: 0,
    databases: 0,
    serviceWorkers: 0,
    manifest: false,
  })
  expect(await context.cookies()).toEqual([])
  expect(requests.filter((url) => FORBIDDEN_HOST.test(url))).toEqual([])
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1),
  ).toBe(true)

  await context.close()
})
