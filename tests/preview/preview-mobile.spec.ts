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

  expect(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)).toBe(false)
})
