import { expect, test, type Page } from '@playwright/test';
import { continuePastMilestone } from './helpers';

const storageKey = 'medicinsk-svenska.sentence-frame-session.v1';
function selectedIds(page: Page): Promise<string[]> {
  return page.evaluate(key => JSON.parse(localStorage.getItem(key)!).selectedCardIds, storageKey);
}

test('desktop and mobile navigation reach all 500 cards and reverse the vocabulary cue', async ({ page }) => {
  await page.goto('/arkisanasto/');
  await page.getByRole('link', { name: 'Lauserungot', exact: true }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Arjen lauserungot');
  for (const width of [390, 360, 320]) {
    await page.setViewportSize({ width, height: 720 });
    const menu = page.getByRole('navigation', { name: 'Arjen ruotsi' });
    const frames = menu.getByRole('link', { name: 'Lauserungot', exact: true });
    await expect(frames).toHaveAttribute('aria-current', 'page');
    const vocabulary = menu.getByRole('link', { name: 'Arkisanasto', exact: true });
    expect((await frames.boundingBox())!.y).toBe((await vocabulary.boundingBox())!.y);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  }
  await page.getByLabel('Kaikki', { exact: true }).check();
  await page.getByLabel('Ruotsi → suomi').check();
  await page.getByRole('link', { name: /Kaikki lauserungot/ }).click();
  await expect(page.locator('#progress')).toHaveText('0 / 500');
  const ids = await selectedIds(page);
  expect(new Set(ids).size).toBe(500);
  await expect(page.locator('#front-term')).toHaveAttribute('lang', 'sv');
  await expect(page.locator('#frame-cue-word')).toHaveAttribute('lang', 'fi');
  const cue = await page.locator('#frame-cue-word').innerText();
  await expect(page.locator('#answer-area')).toBeHidden();
  await page.getByRole('button', { name: 'Näytä vastaus' }).click();
  await expect(page.locator('#back-term .frame-slot')).toHaveText(cue);
  await page.reload();
  await expect(page.locator('#back-term .frame-slot')).toHaveText(cue);
  expect(await selectedIds(page)).toEqual(ids);
});

test('a finished round and a fresh visit both mix cards from the previous round', async ({ page }) => {
  await page.goto('/lauserungot/');
  await page.getByLabel('10', { exact: true }).check();
  await page.getByRole('link', { name: /Kaikki lauserungot/ }).click();
  await expect(page.locator('#progress')).toHaveText('0 / 10');
  const first = await selectedIds(page);
  for (let index = 0; index < 10; index++) {
    await page.getByRole('button', { name: 'Näytä vastaus' }).click();
    await page.getByRole('button', { name: 'Osasin', exact: true }).click();
    await continuePastMilestone(page);
  }
  await page.getByRole('button', { name: 'Uusi kierros' }).click();
  await expect(page.locator('#progress')).toHaveText('0 / 10');
  const second = await selectedIds(page);
  expect(second.filter(id => first.includes(id))).toHaveLength(2);
  await page.getByRole('link', { name: 'Takaisin', exact: true }).click();
  await page.getByLabel('25', { exact: true }).check();
  await page.getByRole('link', { name: /Kaikki lauserungot/ }).click();
  await expect(page.locator('#progress')).toHaveText('0 / 25');
  expect((await selectedIds(page)).filter(id => second.includes(id))).toHaveLength(6);
  await page.getByRole('link', { name: 'Takaisin', exact: true }).click();
  await page.getByLabel('50', { exact: true }).check();
  await page.locator('.deck-row').first().click();
  await expect(page.locator('#progress')).toHaveText('0 / 50');
  const topic = await selectedIds(page);
  expect(topic.every(id => id.startsWith('runko-asiointi-'))).toBe(true);
});
