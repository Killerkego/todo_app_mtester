import { expect, test, type Page } from '@playwright/test'

const PASSWORD = 'jelszo123'

// Minden teszt saját, egyedi felhasználót kap, így párhuzamosan és ismételten is futhatnak.
const uniqueUsername = () => `e2e_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`

async function register(page: Page, username: string) {
  await page.goto('/')
  await page.getByRole('button', { name: 'Regisztrálj' }).click()
  await page.getByLabel('Felhasználónév').fill(username)
  await page.getByLabel('Jelszó').fill(PASSWORD)
  await page.getByRole('button', { name: 'Fiók létrehozása' }).click()
  await expect(page.getByRole('heading', { name: 'Teendők' })).toBeVisible()
}

async function addTodo(page: Page, title: string) {
  await page.getByLabel('Új feladat').fill(title)
  await page.getByRole('button', { name: 'Hozzáadás' }).click()
  await expect(page.getByRole('list', { name: 'Feladatok' }).getByText(title)).toBeVisible()
}

test.describe('Todo app', () => {
  test('shows the login form to anonymous visitors', async ({ page }) => {
    await page.goto('/')

    await expect(page.getByRole('heading', { name: 'Belépés' })).toBeVisible()
    await expect(page.getByLabel('Új feladat')).toHaveCount(0)
  })

  test('registers, then adds, completes, filters, renames and deletes todos', async ({ page }) => {
    await register(page, uniqueUsername())
    await expect(page.getByText('Még nincs feladat')).toBeVisible()

    await addTodo(page, 'Tejet venni')
    await addTodo(page, 'Házi feladat')
    await expect(page.getByText('2 hátralévő feladat')).toBeVisible()

    await page.getByRole('checkbox', { name: 'Tejet venni kész' }).check()
    await expect(page.getByText('1 hátralévő feladat')).toBeVisible()

    await page.getByRole('button', { name: 'Aktív' }).click()
    await expect(page.getByText('Tejet venni')).toHaveCount(0)
    await page.getByRole('button', { name: 'Kész', exact: true }).click()
    await expect(page.getByText('Házi feladat')).toHaveCount(0)
    await page.getByRole('button', { name: 'Összes' }).click()

    await page.getByRole('button', { name: 'Házi feladat szerkesztése' }).click()
    await page.getByLabel('Feladat szerkesztése').fill('DevOps házi')
    await page.keyboard.press('Enter')
    await expect(page.getByText('DevOps házi')).toBeVisible()

    // Újratöltés után is megmarad minden: az adat az adatbázisban van.
    await page.reload()
    await expect(page.getByText('DevOps házi')).toBeVisible()
    await expect(page.getByRole('checkbox', { name: 'Tejet venni kész' })).toBeChecked()

    await page.getByRole('button', { name: 'Tejet venni törlése' }).click()
    await expect(page.getByText('Tejet venni')).toHaveCount(0)
  })

  test('logs out and logs back in, rejecting a wrong password', async ({ page }) => {
    const username = uniqueUsername()
    await register(page, username)
    await addTodo(page, 'Megmaradok')

    await page.getByRole('button', { name: 'Kijelentkezés' }).click()
    await expect(page.getByRole('heading', { name: 'Belépés' })).toBeVisible()

    await page.getByLabel('Felhasználónév').fill(username)
    await page.getByLabel('Jelszó').fill('rossz-jelszo')
    await page.getByRole('button', { name: 'Belépés' }).click()
    await expect(page.getByRole('alert')).toHaveText('Hibás felhasználónév vagy jelszó.')

    await page.getByLabel('Jelszó').fill(PASSWORD)
    await page.getByRole('button', { name: 'Belépés' }).click()
    await expect(page.getByText('Megmaradok')).toBeVisible()
  })

  test('keeps each user’s todos private', async ({ browser }) => {
    const anna = await browser.newPage()
    await register(anna, uniqueUsername())
    await addTodo(anna, 'Anna titka')

    // Külön böngészőkontextus = külön sütik, mint egy másik felhasználó gépe.
    const bela = await (await browser.newContext()).newPage()
    await register(bela, uniqueUsername())
    await expect(bela.getByText('Még nincs feladat')).toBeVisible()
    await expect(bela.getByText('Anna titka')).toHaveCount(0)
  })
})
