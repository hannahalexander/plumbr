import { expect, test, type Page } from '@playwright/test'

// Plays the whole call on a fake clock, so the test does not wait out the pauses.
async function playCall(page: Page) {
  await page.getByRole('button', { name: 'Replay call' }).click()
  const done = page.getByText('Call ended')
  for (let i = 0; i < 300 && !(await done.isVisible()); i++) await page.clock.runFor(1000)
  await expect(done).toBeVisible()
}

test('replays call 05 from fixtures without calling Gemini', async ({ page }) => {
  const geminiCalls: string[] = []
  page.on('request', (r) => {
    if (r.url().includes('/api/gemini')) geminiCalls.push(r.url())
  })
  await page.clock.install()
  await page.goto('/')
  await playCall(page)

  await expect(page.getByTestId('transcript')).toContainText('glue for abs')
  await expect(page.getByTestId('note')).toContainText('same as last time for the Henderson job')
  // The correction updates the 1/2" elbows in place: one row, two quotes, the new quantity.
  const elbows = page.getByTestId('item').filter({ hasText: 'half dozen' })
  await expect(elbows).toHaveCount(1)
  await expect(elbows).toContainText('“eight”')
  await expect(elbows.getByTestId('quantity')).toHaveText('8')
  await expect(elbows).toHaveAttribute('data-id', 'item-5')
  await expect(elbows.getByTestId('source')).toHaveCount(2)

  // "some 90s" stays a question. "White" is heard, and only a later tap can confirm it.
  const drainElbows = page.locator('[data-testid="item"][data-id="item-2"]')
  await expect(drainElbows.getByTestId('quantity')).toHaveText('unclear')
  await expect(drainElbows).toContainText('“some”')
  await expect(drainElbows.getByTestId('material')).toHaveText('PVC')
  await expect(drainElbows.getByTestId('material')).toHaveAttribute('data-status', 'heard')

  const pex = page.getByTestId('item').filter({ hasText: 'PEX tubing' })
  await expect(pex.getByTestId('quantity')).toHaveText('50')
  await expect(pex.getByTestId('unit')).toHaveText('ft')
  await expect(elbows.getByTestId('unit')).toHaveCount(0)
  expect(geminiCalls).toEqual([])
})

test('live mode sends thinking off and rejects values the customer never said', async ({ page }) => {
  const budgets: unknown[] = []
  await page.route('**/api/gemini', async (route) => {
    budgets.push(route.request().postDataJSON().generationConfig.thinkingConfig.thinkingBudget)
    const heard = (raw: string) => ({ raw, status: 'heard' })
    const first = budgets.length === 1
    const output = {
      items: first
        ? [{ id: null, quote: 'some 90s', part: heard('90s'), size: null, material: heard('PVC'), quantity: heard('six') }]
        : [],
      notes: [],
    }
    await route.fulfill({ json: { candidates: [{ finishReason: 'STOP', content: { parts: [{ text: JSON.stringify(output) }] } }] } })
  })
  await page.clock.install()
  await page.goto('/?live')
  await playCall(page)

  const item = page.getByTestId('item')
  await expect(item).toHaveCount(1)
  await expect(item.getByTestId('part')).toHaveText('90 elbow')
  await expect(item.getByTestId('material')).toHaveText('unclear')
  await expect(item.getByTestId('quantity')).toHaveText('unclear')
  // The stub returned no note, so this one comes from the plain-code backstop.
  await expect(page.getByTestId('note')).toContainText('same as last time for the Henderson job')
  expect(budgets.length).toBeGreaterThan(1)
  expect(new Set(budgets)).toEqual(new Set([0]))
})

test('a failed live call is shown on screen', async ({ page }) => {
  await page.route('**/api/gemini', (route) => route.fulfill({ status: 502, body: '' }))
  await page.clock.install()
  await page.goto('/?live')
  await playCall(page)

  await expect(page.getByRole('alert')).toContainText('Gemini 502')
})
