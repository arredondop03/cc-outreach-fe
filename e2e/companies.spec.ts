import { expect, test } from '@playwright/test'

import { seedCompanies } from './seed-companies.ts'

const { ready } = seedCompanies

// Filtering, search and empty states are unit-tested in src/pages/CompaniesPage.test.tsx.
test.describe('companies list', () => {
  test('lists a company from the real backend with its role and status', async ({ page }) => {
    await page.goto('/companies')
    const row = page.getByRole('row', { name: ready.name })
    await expect(row).toContainText(ready.domain)
    await expect(row).toContainText(ready.role)
    await expect(row).toContainText('ready for sequence')
  })
})

test.describe('company lifecycle', () => {
  test('creates a company through the drawer and lists it', async ({ page }) => {
    const suffix = Date.now()
    const companyName = `Created Co ${suffix}`
    await page.goto('/companies')
    await page.getByRole('button', { name: 'New company' }).click()
    const drawer = page.getByRole('dialog')
    await drawer.getByLabel('Name').fill(companyName)
    await drawer.getByLabel('Domain').fill(`created-${suffix}.example.com`)
    await drawer.getByLabel('LinkedIn URL').fill(`https://www.linkedin.com/company/created-${suffix}`)
    await drawer.getByRole('button', { name: 'Save' }).click()
    await expect(drawer).toBeHidden()
    await expect(page.getByRole('row', { name: companyName })).toContainText('new')

    await page.reload()
    await expect(page.getByRole('row', { name: companyName })).toBeVisible()
  })

  test('archives a company from its detail page and moves it to the archived filter', async ({
    page,
  }) => {
    const suffix = Date.now() + 1
    const companyName = `Archive Co ${suffix}`
    await page.goto('/companies')
    await page.getByRole('button', { name: 'New company' }).click()
    const drawer = page.getByRole('dialog')
    await drawer.getByLabel('Name').fill(companyName)
    await drawer.getByLabel('Domain').fill(`archive-${suffix}.example.com`)
    await drawer.getByLabel('LinkedIn URL').fill(`https://www.linkedin.com/company/archive-${suffix}`)
    await drawer.getByRole('button', { name: 'Save' }).click()
    await expect(drawer).toBeHidden()

    await page.getByRole('link', { name: companyName }).click()
    await expect(page.getByRole('heading', { name: companyName })).toBeVisible()
    await page.getByRole('button', { name: 'Archive company' }).click()
    await expect(page.getByRole('button', { name: 'Archive company' })).toBeHidden()
    await expect(page.getByText('archived', { exact: true })).toBeVisible()

    await page.getByRole('link', { name: '← Companies' }).click()
    await expect(page.getByRole('row', { name: companyName })).toBeHidden()
    await page.getByRole('button', { name: 'archived', exact: true }).click()
    await expect(page.getByRole('row', { name: companyName })).toContainText('archived')
  })
})
