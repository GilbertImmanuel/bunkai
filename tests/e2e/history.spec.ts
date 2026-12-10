import { expect, test } from './fixtures'

test('history menu deletes and restores the active query', async ({ page }) => {
  await page.goto('/')
  await page.getByTestId('sample-card').click()
  await expect(page.getByTestId('workspace-view')).toBeVisible()

  const trigger = page.locator('[data-history-menu="sample"]')
  await expect(trigger.locator('.history-strip i')).toHaveCount(3)
  await trigger.click()

  const menu = page.getByTestId('history-menu')
  await expect(menu).toBeVisible()
  await expect(trigger).toHaveAttribute('aria-expanded', 'true')
  await expect(menu.getByRole('menuitem', { name: 'Pin to top' })).toBeFocused()
  await page.screenshot({ path: 'test-results/history-menu-1280x800.png' })

  await page.keyboard.press('Escape')
  await expect(menu).toHaveCount(0)
  await expect(trigger).toBeFocused()

  await trigger.click()
  await page.getByRole('menuitem', { name: 'Delete query' }).click()
  await expect(page.locator('[data-history-id="sample"]')).toHaveCount(0)
  await expect(page.getByTestId('toast')).toContainText('Query deleted')
  await expect(page.getByTestId('workspace-view')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Save' })).toBeEnabled()

  await page.getByTestId('toast').getByRole('button', { name: 'Undo' }).click()
  await expect(page.locator('[data-history-id="sample"]')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Saved' })).toBeDisabled()
})

test('history query deletion persists after reload', async ({ page }) => {
  await page.goto('/')
  await page.locator('[data-history-menu="s-b"]').click()
  await page.getByRole('menuitem', { name: 'Delete query' }).click()

  await expect(page.locator('[data-history-id="s-b"]')).toHaveCount(0)
  await expect(page.getByTestId('toast')).toContainText('Query deleted')

  await page.reload()
  await expect(page.locator('[data-history-id="s-b"]')).toHaveCount(0)
  await expect(page.locator('[data-history-id]')).toHaveCount(2)
})

test('pins sessions in newest-first order, unpins, and persists after reload', async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('[data-history-id]')).toHaveCount(3)

  await page.locator('[data-history-menu="s-a"]').click()
  await page.getByRole('menuitem', { name: 'Pin to top' }).click()
  await page.locator('[data-history-menu="s-b"]').click()
  await page.getByRole('menuitem', { name: 'Pin to top' }).click()

  await expect(page.locator('.history-group').filter({ hasText: 'Pinned' })).toBeVisible()
  await expect
    .poll(() =>
      page
        .locator('[data-history-id]')
        .evaluateAll((nodes) =>
          nodes.slice(0, 2).map((node) => node.getAttribute('data-history-id')),
        ),
    )
    .toEqual(['s-b', 's-a'])
  expect(await page.evaluate(() => localStorage.getItem('bunkai.pins'))).toBe(
    JSON.stringify(['s-b', 's-a']),
  )

  await page.reload()
  await expect(page.locator('[data-history-id]')).toHaveCount(3)
  await expect
    .poll(() =>
      page
        .locator('[data-history-id]')
        .evaluateAll((nodes) =>
          nodes.slice(0, 2).map((node) => node.getAttribute('data-history-id')),
        ),
    )
    .toEqual(['s-b', 's-a'])

  await page.locator('[data-history-menu="s-b"]').click()
  await page.getByRole('menuitem', { name: 'Unpin' }).click()

  const afterUnpin = await page
    .locator('[data-history-id]')
    .evaluateAll((nodes) => nodes.map((node) => node.getAttribute('data-history-id')))
  expect(afterUnpin[0]).toBe('s-a')
  expect(afterUnpin).toContain('s-b')
  expect(await page.evaluate(() => localStorage.getItem('bunkai.pins'))).toBe(
    JSON.stringify(['s-a']),
  )
})

test('prunes missing session ids from the pin store on load', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem(
      'bunkai.pins',
      JSON.stringify(['s-a', 'missing-session', 's-b']),
    )
  })

  await page.goto('/')
  await expect(page.locator('[data-history-id="s-a"]')).toBeVisible()
  await expect(page.locator('.history-group').filter({ hasText: 'Pinned' })).toBeVisible()

  await expect
    .poll(() => page.evaluate(() => localStorage.getItem('bunkai.pins')))
    .toBe(JSON.stringify(['s-a', 's-b']))

  const order = await page
    .locator('[data-history-id]')
    .evaluateAll((nodes) =>
      nodes.slice(0, 2).map((node) => node.getAttribute('data-history-id')),
    )
  expect(order).toEqual(['s-a', 's-b'])
})

test('removes a deleted session from the pin store', async ({ page }) => {
  await page.goto('/')
  await page.locator('[data-history-menu="s-a"]').click()
  await page.getByRole('menuitem', { name: 'Pin to top' }).click()
  await expect
    .poll(() => page.evaluate(() => localStorage.getItem('bunkai.pins')))
    .toBe(JSON.stringify(['s-a']))

  await page.locator('[data-history-menu="s-a"]').click()
  await page.getByRole('menuitem', { name: 'Delete query' }).click()

  await expect(page.locator('[data-history-id="s-a"]')).toHaveCount(0)
  await expect.poll(() => page.evaluate(() => localStorage.getItem('bunkai.pins'))).toBe('[]')
  await expect(page.locator('.history-group').filter({ hasText: 'Pinned' })).toHaveCount(0)
})
