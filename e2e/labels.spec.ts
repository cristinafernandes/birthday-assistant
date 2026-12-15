import { expect, test } from '@playwright/test'
import { seed, signIn } from './helpers/seed'

test.beforeEach(async ({ page }) => {
  await signIn(page)
})

test('a new label can be given to a person', async ({ page }) => {
  await seed(page, [{ name: 'Ana', birth_day: 12, birth_month: 5 }])
  await page.goto('/people')
  await page.getByRole('link', { name: 'Manage labels' }).click()
  await page.getByRole('button', { name: 'Create label' }).click()

  await page.getByLabel('Label name').fill('Book club')
  await page.getByRole('group', { name: 'Colour', exact: true }).getByRole('radio', { name: 'rose' }).check()
  await page.getByRole('button', { name: 'Save label' }).click()
  await expect(page.getByRole('button', { name: /Book club.*0 people/ })).toBeVisible()

  await page.getByRole('link', { name: 'People' }).click()
  await page.getByRole('link', { name: /^Ana/ }).click()
  await page.getByRole('radio', { name: 'Book club' }).check()
  await page.getByRole('button', { name: 'Save' }).click()

  await expect(page.getByRole('link', { name: /Ana.*Book club/ })).toBeVisible()
})

test('a duplicate, unnamed or colourless label is refused', async ({ page }) => {
  await seed(page)
  await page.goto('/labels')
  await page.getByRole('button', { name: 'Create label' }).click()
  const create = page.getByRole('button', { name: 'Save label' })

  await create.click()
  await expect(page.getByRole('alert')).toHaveText('Enter a name.')
  await page.getByLabel('Label name').fill('family')
  await create.click()
  await expect(page.getByRole('alert')).toHaveText('Choose a colour.')
  await page.getByRole('radio', { name: 'rose' }).check()
  await create.click()
  await expect(page.getByRole('alert')).toHaveText('You already have a label with that name.')
})

test("changing a label's colour is remembered", async ({ page }) => {
  await seed(page)
  await page.goto('/labels')
  const colours = page.getByRole('group', { name: 'Colour for Family' })

  await page.getByRole('button', { name: /Family/ }).click()
  await expect(colours.getByRole('radio', { name: 'terracotta' })).toBeChecked()
  await colours.getByRole('radio', { name: 'sky' }).click()
  await expect(colours.getByRole('radio', { name: 'sky' })).toBeChecked()

  await page.reload()
  await page.getByRole('button', { name: /Family/ }).click()
  await expect(colours.getByRole('radio', { name: 'sky' })).toBeChecked()
})

test('removing a label moves its people to Other', async ({ page }) => {
  await seed(page, [{ name: 'Ana', birth_day: 12, birth_month: 5, label: 'Family' }])
  await page.goto('/labels')
  await page.getByRole('button', { name: /Family/ }).click()
  await page.getByRole('button', { name: 'Remove', exact: true }).click()

  const dialog = page.getByRole('dialog', { name: 'Remove Family?' })
  await expect(dialog).toContainText(
    'Are you sure you want to remove this label? 1 person will be relabelled as "Other" if you proceed.',
  )
  await dialog.getByRole('button', { name: 'Remove' }).click()
  await expect(page.getByRole('button', { name: /Family/ })).toHaveCount(0)

  await page.getByRole('link', { name: 'People' }).click()
  await expect(page.getByRole('link', { name: /Ana.*Other/ })).toBeVisible()
})

test('Other cannot be renamed or removed', async ({ page }) => {
  await seed(page)
  await page.goto('/labels')
  await page.getByRole('button', { name: /Other/ }).click()

  await expect(page.getByRole('group', { name: 'Colour for Other' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Remove', exact: true })).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Rename', exact: true })).toHaveCount(0)
})

test('removing a label offers to rename it instead', async ({ page }) => {
  await seed(page, [{ name: 'Ana', birth_day: 12, birth_month: 5, label: 'Family' }])
  await page.goto('/labels')
  await page.getByRole('button', { name: /Family/ }).click()
  await page.getByRole('button', { name: 'Remove', exact: true }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Rename instead' }).click()

  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.getByLabel('New name for Family')).toBeFocused()
  await expect(page.getByRole('button', { name: /Family.*1 person/ })).toBeVisible()
})

test('removing a label nobody has needs no warning', async ({ page }) => {
  await seed(page)
  await page.goto('/labels')
  await page.getByRole('button', { name: /Family/ }).click()
  await page.getByRole('button', { name: 'Remove', exact: true }).click()

  await expect(page.getByRole('button', { name: /Family/ })).toHaveCount(0)
})

test('renaming a label warns how many people are affected', async ({ page }) => {
  await seed(page, [
    { name: 'Ana', birth_day: 12, birth_month: 5, label: 'Family' },
    { name: 'Rui', birth_day: 13, birth_month: 5, label: 'Family' },
  ])
  await page.goto('/labels')
  await page.getByRole('button', { name: /Family/ }).click()
  await page.getByLabel('New name for Family').fill('Relatives')
  await page.getByRole('button', { name: 'Rename', exact: true }).click()
  const dialog = page.getByRole('dialog', { name: 'Rename Family to Relatives?' })
  await expect(dialog).toContainText('2 people labelled Family will now be under Relatives.')

  await dialog.getByRole('button', { name: 'Keep' }).click()
  await expect(page.getByRole('button', { name: /Family.*2 people/ })).toBeVisible()

  await page.getByRole('button', { name: 'Rename', exact: true }).click()
  await dialog.getByRole('button', { name: 'Rename' }).click()
  await expect(page.getByRole('button', { name: /Relatives.*2 people/ })).toBeVisible()

  await page.getByRole('link', { name: 'People' }).click()
  await expect(page.getByRole('link', { name: /Ana.*Relatives/ })).toBeVisible()
  await expect(page.getByRole('link', { name: /Rui.*Relatives/ })).toBeVisible()
})

test('renaming a label nobody has needs no warning', async ({ page }) => {
  await seed(page)
  await page.goto('/labels')
  await page.getByRole('button', { name: /Family/ }).click()
  await page.getByLabel('New name for Family').fill('Relatives')
  await page.getByRole('button', { name: 'Rename', exact: true }).click()

  await expect(page.getByRole('button', { name: /Relatives.*0 people/ })).toBeVisible()
})

test('a label cannot be renamed to nothing or to another label', async ({ page }) => {
  await seed(page)
  await page.goto('/labels')
  await page.getByRole('button', { name: /Family/ }).click()

  await page.getByLabel('New name for Family').fill(' ')
  await page.getByRole('button', { name: 'Rename', exact: true }).click()
  await expect(page.getByRole('alert')).toHaveText('Enter a name.')

  await page.getByLabel('New name for Family').fill('friends')
  await page.getByRole('button', { name: 'Rename', exact: true }).click()
  await expect(page.getByRole('alert')).toHaveText('You already have a label with that name.')
})

test('only colours no other label uses are offered', async ({ page }) => {
  await seed(page)
  await page.goto('/labels')
  await page.getByRole('button', { name: 'Create label' }).click()
  const newLabel = page.getByRole('group', { name: 'Colour', exact: true })

  // The defaults use terracotta, honey, sage, dusty blue, lavender, eucalyptus and taupe.
  const offered = newLabel.getByRole('radio')
  await expect(offered).toHaveCount(3)
  await expect(newLabel.getByRole('radio', { name: 'mauve' })).toBeVisible()
  await expect(newLabel.getByRole('radio', { name: 'terracotta' })).toHaveCount(0)

  // A label is offered its own colour too.
  await page.getByRole('button', { name: /Family/ }).click()
  const family = page.getByRole('group', { name: 'Colour for Family' })
  await expect(family.getByRole('radio')).toHaveCount(4)
  await expect(family.getByRole('radio', { name: 'terracotta' })).toBeChecked()

  // Taking a colour removes it from the others; freeing it gives it back.
  await family.getByRole('radio', { name: 'mauve' }).click()
  await expect(family.getByRole('radio', { name: 'mauve' })).toBeChecked()
  await expect(newLabel.getByRole('radio', { name: 'mauve' })).toHaveCount(0)
  await expect(newLabel.getByRole('radio', { name: 'terracotta' })).toBeVisible()
})

test('colours can be added one after another and are saved', async ({ page }) => {
  await seed(page, [{ name: 'Ana', birth_day: 12, birth_month: 5, label: 'Family' }])
  await page.clock.setFixedTime(new Date(2026, 4, 1))
  await page.goto('/labels')
  await page.getByRole('button', { name: 'Create label' }).click()
  const newLabel = page.getByRole('group', { name: 'Colour', exact: true })

  for (const hex of ['#1a237e', '#7b1fa2']) {
    await newLabel.getByRole('button', { name: 'Add a colour' }).click()
    await newLabel.getByLabel('Colour code').fill(hex)
    await newLabel.getByRole('button', { name: 'Add colour' }).click()
    await expect(newLabel.getByRole('radio', { name: `colour ${hex}` })).toBeVisible()
  }

  await page.reload()
  await page.getByRole('button', { name: 'Create label' }).click()
  await expect(newLabel.getByRole('radio', { name: 'colour #1a237e' })).toBeVisible()
  await expect(newLabel.getByRole('radio', { name: 'colour #7b1fa2' })).toBeVisible()

  // A new colour can be given to a label, and shows on the calendar.
  await page.getByRole('button', { name: /Family/ }).click()
  await page.getByRole('group', { name: 'Colour for Family' }).getByRole('radio', { name: 'colour #7b1fa2' }).click()
  await expect(newLabel.getByRole('radio', { name: 'colour #7b1fa2' })).toHaveCount(0)
  await page.getByRole('link', { name: 'Calendar' }).click()
  await expect(page.getByRole('button', { name: '12 May: Ana' })).toHaveCSS('background-image', /rgb\(123, 31, 162\)/)
})

test('a colour can be removed with its x', async ({ page }) => {
  await seed(page)
  await page.goto('/labels')
  await page.getByRole('button', { name: 'Create label' }).click()
  const newLabel = page.getByRole('group', { name: 'Colour', exact: true })

  await newLabel.getByRole('button', { name: 'Remove mauve from your colours' }).click()
  await expect(newLabel.getByRole('radio', { name: 'mauve' })).toHaveCount(0)

  await page.reload()
  await page.getByRole('button', { name: 'Create label' }).click()
  await expect(newLabel.getByRole('radio', { name: 'sky' })).toBeVisible()
  await expect(newLabel.getByRole('radio', { name: 'mauve' })).toHaveCount(0)
})

test('a label keeps a colour that is removed from the list', async ({ page }) => {
  await seed(page)
  await page.goto('/labels')
  await page.getByRole('button', { name: /Family/ }).click()
  const family = page.getByRole('group', { name: 'Colour for Family' })

  await family.getByRole('button', { name: 'Remove terracotta from your colours' }).click()

  await expect(family.getByRole('radio', { name: 'terracotta' })).toBeChecked()
  await expect(family.getByRole('button', { name: 'Remove terracotta from your colours' })).toHaveCount(0)
})

test('a colour already in the list cannot be added again', async ({ page }) => {
  await seed(page)
  await page.goto('/labels')
  await page.getByRole('button', { name: 'Create label' }).click()
  const newLabel = page.getByRole('group', { name: 'Colour', exact: true })

  await newLabel.getByRole('button', { name: 'Add a colour' }).click()
  await newLabel.getByLabel('Colour code').fill('#b98aa9')
  await newLabel.getByRole('button', { name: 'Add colour' }).click()

  await expect(page.getByRole('alert')).toHaveText('That colour is already in your colours.')
})

test('the colour picker has its own Add and Cancel buttons', async ({ page }) => {
  await seed(page)
  await page.goto('/labels')
  await page.getByRole('button', { name: 'Create label' }).click()
  const newLabel = page.getByRole('group', { name: 'Colour', exact: true })
  const picker = newLabel.getByRole('group', { name: 'New colour' })

  await newLabel.getByRole('button', { name: 'Add a colour' }).click()
  await picker.getByLabel('Colour code').fill('#1a237e')
  await picker.getByRole('button', { name: 'Cancel' }).click()
  await expect(picker).toHaveCount(0)
  await expect(newLabel.getByRole('radio', { name: 'colour #1a237e' })).toHaveCount(0)

  await newLabel.getByRole('button', { name: 'Add a colour' }).click()
  await picker.getByRole('slider', { name: 'Hue' }).click() // drag the hue to the middle
  await picker.getByRole('button', { name: 'Add colour' }).click()
  await expect(picker).toHaveCount(0)
  await expect(newLabel.getByRole('radio', { name: /^colour #/ })).toHaveCount(1)
})

test('the new label form opens from the top and closes again', async ({ page }) => {
  await seed(page)
  await page.goto('/labels')
  const open = page.getByRole('button', { name: 'Create label' })
  await expect(page.getByLabel('Label name')).toHaveCount(0)

  await open.click()
  await expect(page.getByLabel('Label name')).toBeFocused()
  await page.getByRole('button', { name: 'Cancel' }).click()
  await expect(page.getByLabel('Label name')).toHaveCount(0)

  await open.click()
  await page.getByLabel('Label name').fill('Book club')
  await page.getByRole('group', { name: 'Colour', exact: true }).getByRole('radio', { name: 'mauve' }).check()
  await page.getByRole('button', { name: 'Save label' }).click()
  await expect(page.getByRole('button', { name: /Book club/ })).toBeVisible()
  await expect(page.getByLabel('Label name')).toHaveCount(0)
})
