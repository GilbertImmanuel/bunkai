import { expect, test } from '@playwright/test'

test.use({
  viewport: { width: 390, height: 844 },
  isMobile: true,
  hasTouch: true,
  deviceScaleFactor: 2,
})

test('phone uses the sample drawer and breakdown sheet', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByTestId('preview-reading')).toBeVisible()
  await expect(page.locator('.samples')).toHaveCSS('visibility', 'hidden')

  await page.getByRole('button', { name: 'Toggle samples' }).click()
  await expect(page.locator('.samples')).toHaveCSS('visibility', 'visible')
  await page.locator('.sample-item').nth(2).click()
  await expect(page.locator('.samples')).toHaveCSS('visibility', 'hidden')
  await expect(page).toHaveURL(/\?s=run-03$/)

  await page.locator('[data-chunk="2"]').click()
  const aside = page.locator('.aside')
  await expect(aside).toHaveAttribute('data-open', 'true')
  await expect(aside.getByTestId('preview-tab-breakdown')).toHaveAttribute('aria-selected', 'true')
  await expect(aside.locator('.chunk-head')).toContainText('Chunk 02')

  await aside.getByTestId('preview-tab-receipt').click()
  await expect(aside.locator('.receipt-body')).toContainText('deepseek-v4.1-flash')
  await aside.getByTestId('preview-output-raw').click()
  await expect(aside.getByTestId('preview-raw-output')).toBeVisible()

  await page.getByRole('button', { name: 'Close details' }).click()
  await expect(aside).toHaveAttribute('data-open', 'false')

  expect(
    await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1),
  ).toBe(false)
})

test('skips the Japanese webfont, labels controls, and keeps touch targets large enough', async ({
  page,
}) => {
  const requests: string[] = []
  const errors: string[] = []
  page.on('request', (request) => requests.push(request.url()))
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text())
  })

  await page.goto('/')
  await expect(page.getByTestId('preview-reading')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
  expect(requests.some((url) => /shippori/i.test(url))).toBe(false)
  const sentenceFont = await page
    .locator('p.sentence')
    .evaluate((element) => getComputedStyle(element).fontFamily)
  expect(sentenceFont).toContain('Yu Mincho')
  expect(sentenceFont).not.toContain('Shippori')

  await expect(
    page.getByRole('button', { name: '文 Bunkai Preview home', exact: true }),
  ).toBeVisible()
  await expect(page.getByRole('button', { name: 'Toggle details', exact: true })).toBeVisible()
  const repoBox = await page.locator('a.repo-link').boundingBox()
  expect(repoBox?.width ?? 0).toBeGreaterThanOrEqual(44)
  expect(repoBox?.height ?? 0).toBeGreaterThanOrEqual(44)

  await expect(page.locator('.samples')).toHaveAttribute('data-ready', 'false')
  await page.getByRole('button', { name: 'Toggle samples', exact: true }).click()
  await expect(page.locator('.samples')).toHaveAttribute('data-ready', 'true')
  await page.keyboard.press('Escape')

  await page.locator('[data-chunk="2"]').click()
  await expect(page.locator('.aside')).toHaveAttribute('data-ready', 'true')
  await expect(page.getByRole('button', { name: 'Previous chunk', exact: true })).toHaveText(
    'Previous',
  )
  await expect(page.getByRole('button', { name: 'Next chunk', exact: true })).toHaveText('Next')
  expect(requests.some((url) => /shippori/i.test(url))).toBe(false)
  expect(errors).toEqual([])
})
