import type { Page } from '@playwright/test';
import { expect, savePreferences, test } from './test';

function countRequests(page: Page, path: string) {
	const counter = { count: 0 };
	page.on('request', (request) => {
		if (new URL(request.url()).pathname === path) counter.count++;
	});
	return counter;
}

test.beforeEach(({ page }) => savePreferences(page, { language: 'fr' }));

test('shows that suggestions are loading', async ({ page, open, search, options, hold }) => {
	await open('/');
	const release = await hold('/api/suggest');
	const spinner = page.getByTestId('suggestions-loading');

	await search.fill('boo');
	await expect(spinner).toBeVisible();
	release();
	await expect(options).toHaveCount(4);
	await expect(spinner).toHaveCount(0);
});

test('drops a search that is still loading when the text changes', async ({
	page,
	open,
	search,
	options,
	hold
}) => {
	await open('/');
	const release = await hold('/api/suggest');
	const started = page.waitForRequest('/api/suggest');
	const canceled = page.waitForEvent('requestfailed');

	await search.fill('boo');
	const first = await started;
	await search.fill('scho');
	expect(await canceled).toBe(first);
	release();
	await expect(options.first()).toHaveText(/^school\s/);
});

test('does not open suggestions after the search was submitted', async ({
	page,
	open,
	search,
	options,
	hold
}) => {
	await open('/');
	const release = await hold('/api/suggest');
	const started = page.waitForRequest('/api/suggest');
	const canceled = page.waitForEvent('requestfailed');

	await search.fill('book');
	const first = await started;
	await search.press('Enter');
	expect(await canceled).toBe(first);
	release();
	await expect(page).toHaveURL('/en-fr/book');
	await expect(options).toHaveCount(0);
});

test('shows that a word is loading', async ({ page, open, search, hold }) => {
	await open('/');
	const progress = page.getByRole('progressbar', { name: 'Loading…' });
	const skeleton = page.getByTestId('translation-skeleton');
	const table = page.getByRole('table');

	const releaseFirst = await hold('/api/lookup');
	await search.fill('book');
	await search.press('Enter');
	await expect(progress).toBeVisible();
	releaseFirst();
	await expect(table).toContainText('livre');
	await expect(progress).toHaveCount(0);

	// From one word to the next, placeholders replace the old translations
	const releaseSecond = await hold('/api/lookup');
	await search.fill('school');
	await search.press('Enter');
	await expect(skeleton).toBeVisible();
	await expect(table).toHaveCount(0);
	releaseSecond();
	await expect(table).toContainText('école');
	await expect(skeleton).toHaveCount(0);
});

test('remembers suggestions', async ({ page, open, search, options }) => {
	await open('/');
	const requests = countRequests(page, '/api/suggest');
	for (let i = 0; i < 3; i++) {
		await search.fill('boo');
		await expect(options).toHaveCount(4);
		await search.fill('');
		await expect(options).toHaveCount(0);
	}
	expect(requests.count).toBe(1);

	// The other translation language has its own suggestions
	await page.locator('summary').click();
	await page.getByRole('button', { name: 'Deutsch' }).click();
	const again = page.waitForRequest('/api/suggest');
	await search.fill('boo');
	expect((await again).postDataJSON()).toEqual({ prefix: 'boo', lang: 'de' });
});

test('remembers words', async ({ page, open, search }) => {
	await open('/en-fr/book');
	const requests = countRequests(page, '/api/lookup');
	const table = page.getByRole('table');

	await search.fill('school');
	await search.press('Enter');
	await expect(table).toContainText('école');
	await page.goBack();
	await expect(table).toContainText('livre');
	await page.goForward();
	await expect(table).toContainText('école');
	// One for each language of the pair
	expect(requests.count).toBe(2);
});
