import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { expect, savePreferences, test } from './test';

const PAGES = [
	'/',
	'/en-fr/book',
	'/en-fr/pain',
	'/en-fr/zzzzqqq',
	'/about',
	'/contact',
	'/privacy',
	'/terms',
	'/missing'
];

async function expectAccessible(page: Page, state: string) {
	const { violations } = await new AxeBuilder({ page })
		.withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'])
		.analyze();
	const problems = violations.flatMap(({ id, nodes }) =>
		nodes.map((node) => `${id}: ${node.target.join(' ')}`)
	);
	expect(problems, `accessibility problems on ${state}`).toEqual([]);
}

for (const theme of ['light', 'dark']) {
	test.describe(`${theme} theme`, () => {
		// One test per page: together they could run out of time on a slow machine
		for (const path of PAGES) {
			test(`${path} is accessible`, async ({ page, open }) => {
				await savePreferences(page, { theme, language: 'fr' });
				await open(path);
				await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
				await expectAccessible(page, path);
			});
		}

		test('the language tooltip is accessible', async ({ page, open }) => {
			await savePreferences(page, { theme });
			await open('/');
			await expect(page.getByRole('status')).toBeVisible();
			await expectAccessible(page, 'the tooltip');
		});

		test('the suggestion list is accessible', async ({ page, open, search, options }) => {
			await savePreferences(page, { theme, language: 'fr' });
			await open('/');
			await search.fill('boo');
			await expect(options).toHaveCount(4);
			await search.press('ArrowDown');
			await expect(page.getByRole('option', { selected: true })).toHaveCount(1);
			// axe doesn't report a list without a name
			await expect(page.getByRole('listbox', { name: 'Suggestions' })).toBeVisible();
			await expectAccessible(page, 'the suggestion list');
		});

		test('the loading state is accessible', async ({ page, open, search, hold }) => {
			await savePreferences(page, { theme, language: 'fr' });
			await open('/en-fr/book');
			const release = await hold('/api/lookup');
			await search.fill('school');
			await search.press('Enter');
			await expect(page.getByTestId('translation-skeleton')).toBeVisible();
			await expect(page.getByRole('progressbar', { name: 'Loading…' })).toBeVisible();
			await expectAccessible(page, 'the loading state');
			release();
			await expect(page.getByRole('table')).toContainText('école');
		});

		test('the special characters are accessible', async ({ page, open }) => {
			await savePreferences(page, { theme, language: 'fr' });
			await open('/');
			const name = 'Special characters keyboard';
			await page.getByRole('button', { name }).click();
			await expect(page.getByRole('group', { name })).toBeVisible();
			await expectAccessible(page, 'the special characters');
		});

		test('the translation language menu is accessible', async ({ page, open }) => {
			await savePreferences(page, { theme, language: 'fr' });
			await open('/');
			await page.locator('summary').click();
			await expect(page.getByRole('button', { name: 'Deutsch' })).toBeVisible();
			await expectAccessible(page, 'the translation language menu');
		});
	});
}
