import { expect, test } from '@playwright/test'

test('loads the app and shows the Plumbr heading', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Plumbr' })).toBeVisible()
})
