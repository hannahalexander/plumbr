import { expect, test, type Page } from '@playwright/test'

const card = (page: Page, name: string) => page.getByRole('article', { name: new RegExp(name) })
const line = (page: Page, name: string) => page.getByRole('listitem', { name })
const approve = (page: Page) => page.getByRole('button', { name: /^Approve \+ send/ })
const tap = (page: Page, name: string, choice: string | RegExp) =>
  card(page, name).getByRole('button', { name: choice }).click()

test.beforeEach(async ({ page }) => {
  await page.goto('/quote.html')
})

test('matches and reasons appear, and nothing uncertain is guessed', async ({ page }) => {
  const pex = line(page, 'PEX-A TUBING 3/4 X 100FT WHITE')
  await expect(pex.getByLabel('Flagged')).toBeVisible()
  await expect(page.getByRole('region', { name: 'Quote' })).toContainText('Total: $0.00')
  await expect(line(page, '1 1/4 ball valve')).toContainText('Not stocked: we carry no "1 1/4 ball valve".')
  await expect(line(page, 'PVC DWV SANITARY TEE HXHXH 2')).toContainText('qty?')
  await expect(line(page, 'PVC DWV SANITARY TEE HXHXH 2').getByLabel('Flagged')).toBeVisible()
  await expect(line(page, '1/2 90s')).toContainText('8 x')
  await expect(page.getByRole('article')).toHaveCount(5)
  await expect(card(page, 'white or black').getByRole('button', { name: 'White (PVC) (heard)' })).toBeVisible()
  await expect(card(page, 'Check by hand')).toContainText('same as last time for the Henderson job')
  await expect(approve(page)).toBeDisabled()

  await tap(page, 'connecting the 3/4', 'They have connectors')
  await expect(pex).toContainText('1 x')
  await expect(pex).toContainText('You asked for "50 feet"; it comes in 100 ft lengths.')

  await card(page, 'white or black').getByRole('button', { name: /^White/ }).click()
  await expect(line(page, 'PVC CEMENT MED BODY CLEAR 8OZ')).toContainText('qty?')
  await expect(line(page, 'PRIMER PURPLE 8OZ')).toContainText('PVC cement needs primer.')
  await expect(line(page, 'ALL PURPOSE CEMENT ABS/PVC/CPVC 8OZ')).toHaveCount(0)
  await expect(line(page, 'PVC DWV SANITARY TEE HXHXH 2')).toContainText('You said "2-inch", "White", "tees"')
})

test('resolving the elbows card, approving, and seeing the confirmation', async ({ page }) => {
  await tap(page, 'flapper', 'Checked by hand')
  const elbows = card(page, 'copper sweat or SharkBite')
  await expect(elbows).toContainText('CU-90-050')
  await elbows.getByRole('button', { name: /SB-U248LF/ }).click()
  await expect(elbows).toHaveCount(0)
  await expect(line(page, 'PUSH 90 ELBOW 1/2')).toContainText('$91.20')

  await card(page, 'white or black').getByRole('button', { name: /^White/ }).click()
  await card(page, 'connecting the 3/4').getByRole('button', { name: 'They have connectors' }).click()
  await expect(approve(page)).toBeDisabled()
  await card(page, 'Check by hand').getByRole('button', { name: 'Checked by hand' }).click()
  await approve(page).click()

  const sent = page.getByRole('region', { name: 'Confirmation text' })
  await expect(sent).toContainText('8 x PUSH 90 ELBOW 1/2 (SB-U248LF) $91.20')
  await expect(sent).toContainText('1 x PEX-A TUBING 3/4 X 100FT WHITE (PEXA-075-W100) $89.00')
  await expect(sent).toContainText('Total: $180.20')
  await expect(sent).toContainText('How many of PVC DWV SANITARY TEE HXHXH 2?')
  await expect(sent).toContainText(`We don't stock this: "a 1 1/4 ball valve".`)
  await expect(sent).toContainText('Not on this quote: "same as last time for the Henderson job"')
  await expect(sent).toContainText('Still checking: "a flapper".')
})

test('one open card keeps Approve disabled and its line out of the total', async ({ page }) => {
  await tap(page, 'flapper', 'Checked by hand')
  await card(page, 'white or black').getByRole('button', { name: /^White/ }).click()
  await card(page, 'connecting the 3/4').getByRole('button', { name: 'They have connectors' }).click()
  await card(page, 'Check by hand').getByRole('button', { name: 'Checked by hand' }).click()

  await expect(approve(page)).toBeDisabled()
  await expect(page.getByRole('region', { name: 'Quote' })).toContainText('Total: $89.00')
  await expect(line(page, '1/2 90s').getByLabel('Flagged')).toBeVisible()
})

test('black drain means no PVC fittings go out', async ({ page }) => {
  await card(page, 'white or black').getByRole('button', { name: 'Black (ABS)' }).click()
  await expect(line(page, 'PVC DWV SANITARY TEE HXHXH 2')).toHaveCount(0)
  await expect(line(page, '2-inch tees')).toContainText('Not stocked')
  await expect(line(page, 'ALL PURPOSE CEMENT ABS/PVC/CPVC 8OZ')).toContainText('qty?')
})

test('a card moved to the text is asked there and never confirmed', async ({ page }) => {
  await tap(page, 'flapper', 'Checked by hand')
  const elbows = card(page, 'copper sweat or SharkBite')
  await elbows.getByRole('button', { name: 'Move to text' }).click()
  await expect(elbows).toHaveCount(0)
  await expect(line(page, '1/2 90s').getByLabel('Flagged')).toBeVisible()
  await card(page, 'white or black').getByRole('button', { name: /^White/ }).click()
  await card(page, 'connecting the 3/4').getByRole('button', { name: 'They have connectors' }).click()
  await expect(approve(page)).toBeDisabled()
  await card(page, 'Check by hand').getByRole('button', { name: 'Checked by hand' }).click()
  await approve(page).click()

  const sent = page.getByRole('region', { name: 'Confirmation text' })
  await expect(sent).toContainText('Those half-inch 90s, copper sweat or SharkBite?')
  await expect(sent).toContainText('How many of PVC DWV SANITARY TEE HXHXH 2?')
  await expect(sent).toContainText('Total: $89.00')
  await expect(sent).not.toContainText('SB-U248LF')
  await expect(sent).not.toContainText('CU-90-050')
})

test('an unrecognized part gets its own card and never a product', async ({ page }) => {
  const unknown = card(page, 'What did you need with "flapper"')
  await expect(unknown).toContainText('I could not match this to anything in the catalog.')
  await expect(unknown.getByRole('button')).toHaveText(['Checked by hand', 'Move to text'])
  await expect(line(page, 'flapper').getByLabel('Flagged')).toBeVisible()
})

test('a PEX card moved to the text keeps the tubing out of the total', async ({ page }) => {
  await tap(page, 'flapper', 'Checked by hand')
  await tap(page, 'copper sweat or SharkBite', /SB-U248LF/)
  await tap(page, 'white or black', /^White/)
  await tap(page, 'connecting the 3/4', 'Move to text')
  await tap(page, 'Check by hand', 'Checked by hand')
  await expect(line(page, 'PEX-A TUBING 3/4 X 100FT WHITE').getByLabel('Flagged')).toBeVisible()
  await approve(page).click()

  const sent = page.getByRole('region', { name: 'Confirmation text' })
  await expect(sent).toContainText('How are you connecting the 3/4?')
  await expect(sent).toContainText('Total: $91.20')
  await expect(sent).not.toContainText('PEXA-075-W100')
})

test('adding the 3/4 inch fitting prices the tubing and asks how many fittings', async ({ page }) => {
  await tap(page, 'flapper', 'Checked by hand')
  await tap(page, 'copper sweat or SharkBite', /SB-U248LF/)
  await tap(page, 'white or black', /^White/)
  await tap(page, 'connecting the 3/4', /SB-U256LF/)
  await tap(page, 'Check by hand', 'Checked by hand')
  await expect(line(page, 'PUSH 90 ELBOW 3/4')).toContainText('qty?')
  await approve(page).click()

  const sent = page.getByRole('region', { name: 'Confirmation text' })
  await expect(sent).toContainText('1 x PEX-A TUBING 3/4 X 100FT WHITE (PEXA-075-W100) $89.00')
  await expect(sent).toContainText('How many of PUSH 90 ELBOW 3/4?')
  await expect(sent).toContainText('Total: $180.20')
})
